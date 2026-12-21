import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  createSessionCookieValue,
  getAdminCookieOptions,
  getAllowedAdminLogin,
  getOAuthConfigStatus,
  verifySessionCookieValue,
} from "@/lib/auth";

const ORIGINAL_ENV = { ...process.env };

describe("Admin Auth & Crypto Helpers", () => {
  beforeEach(() => {
    process.env = {
      ...ORIGINAL_ENV,
      ADMIN_SESSION_SECRET: "super-secret-test-key-minimum-32-chars",
      ADMIN_GITHUB_LOGIN: "ilkay-alti",
      GITHUB_CLIENT_ID: "test-client-id",
      GITHUB_CLIENT_SECRET: "test-client-secret",
      NEXT_PUBLIC_SITE_URL: "http://localhost:3100/",
      GITHUB_OAUTH_INCLUDE_PRIVATE: "false",
    };
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  it("reads normalized admin login and OAuth config status", () => {
    process.env.ADMIN_GITHUB_LOGIN = "  Ilkay-Alti  ";
    expect(getAllowedAdminLogin()).toBe("ilkay-alti");

    const ok = getOAuthConfigStatus();
    expect(ok.configured).toBe(true);
    expect(ok.missing).toEqual([]);
    expect(ok.siteUrl).toBe("http://localhost:3100");
    expect(ok.callbackUrl).toBe("http://localhost:3100/api/auth/github/callback");
    expect(ok.includePrivate).toBe(false);

    delete process.env.GITHUB_CLIENT_ID;
    delete process.env.GITHUB_CLIENT_SECRET;
    process.env.ADMIN_SESSION_SECRET = "short";
    delete process.env.ADMIN_GITHUB_LOGIN;
    process.env.GITHUB_OAUTH_INCLUDE_PRIVATE = "true";

    const missing = getOAuthConfigStatus();
    expect(missing.configured).toBe(false);
    expect(missing.missing).toEqual([
      "GITHUB_CLIENT_ID",
      "GITHUB_CLIENT_SECRET",
      "ADMIN_SESSION_SECRET",
      "ADMIN_GITHUB_LOGIN",
    ]);
    expect(missing.includePrivate).toBe(true);
  });

  it("creates and verifies AES-256-GCM + HMAC-SHA256 session cookies", () => {
    const cookie = createSessionCookieValue({
      login: "ilkay-alti",
      name: "İlkay",
      avatarUrl: "https://example.com/avatar.png",
      accessToken: "gho_secret_token_value",
    });

    expect(cookie).toContain(".");
    expect(cookie).not.toContain("gho_secret_token_value");

    const verified = verifySessionCookieValue(cookie);
    expect(verified).not.toBeNull();
    expect(verified?.login).toBe("ilkay-alti");
    expect(verified?.name).toBe("İlkay");
    expect(verified?.accessToken).toBe("gho_secret_token_value");
  });

  it("rejects tampered, malformed, expired, and unauthorized sessions", () => {
    const cookie = createSessionCookieValue({
      login: "ilkay-alti",
      name: "İlkay",
      avatarUrl: "",
      accessToken: "tok",
    });
    const [body, sig] = cookie.split(".");

    expect(verifySessionCookieValue(undefined)).toBeNull();
    expect(verifySessionCookieValue("no-dot-here")).toBeNull();
    expect(verifySessionCookieValue(".")).toBeNull();
    expect(verifySessionCookieValue(`${body}.${sig.slice(0, -1)}X`)).toBeNull();
    expect(verifySessionCookieValue(`${body}x.${sig}`)).toBeNull();

    // Unauthorized user
    const otherUserCookie = createSessionCookieValue({
      login: "intruder-user",
      name: "Intruder",
      avatarUrl: "",
      accessToken: "tok",
    });
    expect(verifySessionCookieValue(otherUserCookie)).toBeNull();

    // Missing/short secret
    process.env.ADMIN_SESSION_SECRET = "too-short";
    expect(() =>
      createSessionCookieValue({
        login: "ilkay-alti",
        name: "İlkay",
        avatarUrl: "",
        accessToken: "tok",
      })
    ).toThrow(/ADMIN_SESSION_SECRET/);
    expect(verifySessionCookieValue(cookie)).toBeNull();
  });

  it("rejects expired session cookie payloads", () => {
    const realNow = Date.now;
    try {
      Date.now = () => 1_700_000_000_000;
      const oldCookie = createSessionCookieValue({
        login: "ilkay-alti",
        name: "İlkay",
        avatarUrl: "",
        accessToken: "tok",
      });
      Date.now = () => 1_700_000_000_000 + 8 * 24 * 60 * 60 * 1000;
      expect(verifySessionCookieValue(oldCookie)).toBeNull();
    } finally {
      Date.now = realNow;
    }
  });

  it("computes secure cookie options properly", () => {
    const devOpts = getAdminCookieOptions(600);
    expect(devOpts.httpOnly).toBe(true);
    expect(devOpts.sameSite).toBe("lax");
    expect(devOpts.maxAge).toBe(600);
    expect(devOpts.secure).toBe(false);

    (process.env as Record<string, string>).NODE_ENV = "production";
    process.env.NEXT_PUBLIC_SITE_URL = "https://matrixfolio.dev";
    const prodOpts = getAdminCookieOptions();
    expect(prodOpts.secure).toBe(true);
  });
});
