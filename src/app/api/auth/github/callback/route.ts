import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  createSessionCookieValue,
  getAdminCookieOptions,
  getAllowedAdminLogin,
  getOAuthConfigStatus,
  OAUTH_STATE_COOKIE,
} from "@/lib/auth";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const status = getOAuthConfigStatus();

  const cookieStore = await cookies();
  const expectedState = cookieStore.get(OAUTH_STATE_COOKIE)?.value;

  if (!status.configured) {
    return NextResponse.redirect(
      new URL("/admin/login?error=oauth_not_configured", status.siteUrl)
    );
  }
  if (!code || !state || !expectedState || state !== expectedState) {
    return NextResponse.redirect(new URL("/admin/login?error=invalid_state", status.siteUrl));
  }

  // Exchange authorization code for GitHub access token
  const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      client_id: process.env.GITHUB_CLIENT_ID,
      client_secret: process.env.GITHUB_CLIENT_SECRET,
      code,
      redirect_uri: status.callbackUrl,
    }),
    cache: "no-store",
  });

  if (!tokenRes.ok) {
    return NextResponse.redirect(
      new URL("/admin/login?error=token_exchange_failed", status.siteUrl)
    );
  }

  const tokenJson = (await tokenRes.json()) as {
    access_token?: string;
    error?: string;
  };
  if (!tokenJson.access_token) {
    return NextResponse.redirect(new URL("/admin/login?error=no_access_token", status.siteUrl));
  }

  // Verify GitHub user identity
  const userRes = await fetch("https://api.github.com/user", {
    headers: {
      Authorization: `Bearer ${tokenJson.access_token}`,
      Accept: "application/vnd.github+json",
      "User-Agent": "matrixfolio-admin-oauth",
    },
    cache: "no-store",
  });

  if (!userRes.ok) {
    return NextResponse.redirect(
      new URL("/admin/login?error=profile_fetch_failed", status.siteUrl)
    );
  }

  const ghUser = (await userRes.json()) as {
    login?: string;
    name?: string | null;
    avatar_url?: string;
  };

  const allowedLogin = getAllowedAdminLogin();
  if (!ghUser.login || ghUser.login.toLowerCase() !== allowedLogin) {
    const denied = NextResponse.redirect(
      new URL(
        `/admin/login?error=forbidden_user&attempted=${encodeURIComponent(ghUser.login || "unknown")}`,
        status.siteUrl
      )
    );
    denied.cookies.delete(OAUTH_STATE_COOKIE);
    return denied;
  }

  const sessionValue = createSessionCookieValue({
    login: ghUser.login,
    name: ghUser.name || ghUser.login,
    avatarUrl: ghUser.avatar_url || "",
    accessToken: tokenJson.access_token,
  });

  const okRes = NextResponse.redirect(new URL("/admin", status.siteUrl));
  okRes.cookies.delete(OAUTH_STATE_COOKIE);
  okRes.cookies.set(ADMIN_COOKIE_NAME, sessionValue, getAdminCookieOptions());
  return okRes;
}
