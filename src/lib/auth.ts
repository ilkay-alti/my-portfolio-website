import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export const ADMIN_COOKIE_NAME = "mf_admin_session";
export const OAUTH_STATE_COOKIE = "mf_gh_oauth_state";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface AdminSession {
  login: string;
  name: string;
  avatarUrl: string;
  accessToken: string;
  exp: number;
}

interface StoredSessionPayload {
  login: string;
  name: string;
  avatarUrl: string;
  encToken: string;
  exp: number;
}

export interface OAuthConfigStatus {
  configured: boolean;
  missing: string[];
  adminLogin: string;
  siteUrl: string;
  callbackUrl: string;
  includePrivate: boolean;
}

function getSessionSecret(): string {
  const secret = process.env.ADMIN_SESSION_SECRET || "";
  if (secret.length < 16) {
    throw new Error("ADMIN_SESSION_SECRET is missing or too short (min 16 chars).");
  }
  return secret;
}

function deriveKey(secret: string): Buffer {
  return crypto.createHash("sha256").update(secret).digest();
}

export function getAllowedAdminLogin(): string {
  return (process.env.ADMIN_GITHUB_LOGIN || "ilkay-alti").trim().toLowerCase();
}

export function getOAuthConfigStatus(): OAuthConfigStatus {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3100").replace(
    /\/+$/,
    ""
  );
  const missing: string[] = [];
  if (!process.env.GITHUB_CLIENT_ID) missing.push("GITHUB_CLIENT_ID");
  if (!process.env.GITHUB_CLIENT_SECRET) missing.push("GITHUB_CLIENT_SECRET");
  if (!process.env.ADMIN_SESSION_SECRET || process.env.ADMIN_SESSION_SECRET.length < 16) {
    missing.push("ADMIN_SESSION_SECRET");
  }
  if (!process.env.ADMIN_GITHUB_LOGIN) missing.push("ADMIN_GITHUB_LOGIN");

  return {
    configured: missing.length === 0,
    missing,
    adminLogin: getAllowedAdminLogin(),
    siteUrl,
    callbackUrl: `${siteUrl}/api/auth/github/callback`,
    includePrivate: process.env.GITHUB_OAUTH_INCLUDE_PRIVATE === "true",
  };
}

function encryptToken(plain: string, secret: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", deriveKey(secret), iv);
  const encrypted = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, encrypted]).toString("base64url");
}

function decryptToken(encoded: string, secret: string): string {
  const buf = Buffer.from(encoded, "base64url");
  if (buf.length < 29) throw new Error("Malformed token");
  const iv = buf.subarray(0, 12);
  const tag = buf.subarray(12, 28);
  const data = buf.subarray(28);
  const decipher = crypto.createDecipheriv("aes-256-gcm", deriveKey(secret), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}

function signData(dataB64: string, secret: string): string {
  return crypto.createHmac("sha256", deriveKey(secret)).update(dataB64).digest("base64url");
}

export function createSessionCookieValue(input: {
  login: string;
  name: string;
  avatarUrl: string;
  accessToken: string;
}): string {
  const secret = getSessionSecret();
  const payload: StoredSessionPayload = {
    login: input.login,
    name: input.name,
    avatarUrl: input.avatarUrl,
    encToken: encryptToken(input.accessToken, secret),
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = signData(body, secret);
  return `${body}.${sig}`;
}

export function verifySessionCookieValue(raw: string | undefined): AdminSession | null {
  if (!raw || !raw.includes(".")) return null;
  let secret: string;
  try {
    secret = getSessionSecret();
  } catch {
    return null;
  }

  const [body, sig] = raw.split(".");
  if (!body || !sig) return null;

  const expectedSig = signData(body, secret);
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(body, "base64url").toString("utf8")
    ) as StoredSessionPayload;
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    if (parsed.login.toLowerCase() !== getAllowedAdminLogin()) {
      return null;
    }
    const accessToken = decryptToken(parsed.encToken, secret);
    return {
      login: parsed.login,
      name: parsed.name,
      avatarUrl: parsed.avatarUrl,
      accessToken,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

export async function getAdminSession(): Promise<AdminSession | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  return verifySessionCookieValue(raw);
}

export async function requireAdminApi(): Promise<
  { session: AdminSession; error?: never } | { session?: never; error: NextResponse }
> {
  const session = await getAdminSession();
  if (!session) {
    return {
      error: NextResponse.json({ error: "Unauthorized — Admin session required." }, { status: 401 }),
    };
  }
  return { session };
}

export function getAdminCookieOptions(maxAge = SESSION_TTL_SECONDS) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production" && process.env.NEXT_PUBLIC_SITE_URL?.startsWith("https://"),
    path: "/",
    maxAge,
  };
}
