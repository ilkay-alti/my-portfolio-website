import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getAdminCookieOptions, getOAuthConfigStatus, OAUTH_STATE_COOKIE } from "@/lib/auth";

export async function GET(request: Request) {
  const status = getOAuthConfigStatus();
  if (!status.configured) {
    const loginUrl = new URL("/admin/login?error=oauth_not_configured", request.url);
    return NextResponse.redirect(loginUrl);
  }

  const state = crypto.randomBytes(24).toString("base64url");
  const scope = status.includePrivate ? "read:user repo" : "read:user public_repo";

  const authUrl = new URL("https://github.com/login/oauth/authorize");
  authUrl.searchParams.set("client_id", process.env.GITHUB_CLIENT_ID!);
  authUrl.searchParams.set("redirect_uri", status.callbackUrl);
  authUrl.searchParams.set("scope", scope);
  authUrl.searchParams.set("state", state);

  const res = NextResponse.redirect(authUrl);
  res.cookies.set(OAUTH_STATE_COOKIE, state, getAdminCookieOptions(600));
  return res;
}
