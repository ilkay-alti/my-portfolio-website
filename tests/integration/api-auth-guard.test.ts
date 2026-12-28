import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ADMIN_COOKIE_NAME, OAUTH_STATE_COOKIE } from "@/lib/auth";
import { testCookieJar } from "../setup/integration-setup";

import * as ProjectsRoute from "@/app/api/admin/projects/route";
import * as ProjectIdRoute from "@/app/api/admin/projects/[id]/route";
import * as SyncStarsRoute from "@/app/api/admin/projects/sync-stars/route";
import * as TagsRoute from "@/app/api/admin/tags/route";
import * as TagIdRoute from "@/app/api/admin/tags/[id]/route";
import * as ServicesRoute from "@/app/api/admin/services/route";
import * as ServiceIdRoute from "@/app/api/admin/services/[id]/route";
import * as InquiriesRoute from "@/app/api/admin/inquiries/route";
import * as InquiryIdRoute from "@/app/api/admin/inquiries/[id]/route";
import * as SettingsRoute from "@/app/api/admin/settings/route";
import * as UploadRoute from "@/app/api/admin/upload/route";
import * as BackupRoute from "@/app/api/admin/backup/route";
import * as GithubSyncRoute from "@/app/api/admin/github/sync/route";
import * as GithubReposRoute from "@/app/api/admin/github/repos/route";
import * as GithubAutoSyncRoute from "@/app/api/admin/github/auto-sync/route";
import * as AuthGithubRoute from "@/app/api/auth/github/route";
import * as AuthCallbackRoute from "@/app/api/auth/github/callback/route";
import * as AuthLogoutRoute from "@/app/api/auth/logout/route";

describe("Admin API Auth Guard Matrix (401 without session)", () => {
  beforeEach(() => {
    testCookieJar.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("blocks every /api/admin/* endpoint with 401 when unauthenticated", async () => {
    const req = () => new Request("http://localhost:3100/api/admin/test", { method: "POST", body: "{}" });
    const ctx = { params: Promise.resolve({ id: "sample-id" }) };

    const responses = await Promise.all([
      ProjectsRoute.GET(),
      ProjectsRoute.POST(req()),
      ProjectIdRoute.GET(req(), ctx),
      ProjectIdRoute.PATCH(req(), ctx),
      ProjectIdRoute.DELETE(req(), ctx),
      SyncStarsRoute.POST(),
      TagsRoute.GET(),
      TagsRoute.POST(req()),
      TagIdRoute.PATCH(req(), ctx),
      TagIdRoute.DELETE(req(), ctx),
      ServicesRoute.GET(),
      ServicesRoute.POST(req()),
      ServiceIdRoute.PATCH(req(), ctx),
      ServiceIdRoute.DELETE(req(), ctx),
      InquiriesRoute.GET(),
      InquiryIdRoute.PATCH(req(), ctx),
      InquiryIdRoute.DELETE(req(), ctx),
      SettingsRoute.GET(),
      SettingsRoute.PATCH(req()),
      UploadRoute.POST(req()),
      BackupRoute.GET(),
      BackupRoute.POST(req()),
      GithubSyncRoute.POST(),
      GithubReposRoute.GET(),
      GithubAutoSyncRoute.GET(),
      GithubAutoSyncRoute.PATCH(req()),
      GithubAutoSyncRoute.POST(),
    ]);

    expect(responses).toHaveLength(27);
    for (const res of responses) {
      expect(res.status).toBe(401);
    }
  });
});

describe("GitHub OAuth Routes (/api/auth/github, callback, logout)", () => {
  const ORIGINAL_ENV = { ...process.env };

  beforeEach(() => {
    testCookieJar.clear();
    process.env = {
      ...ORIGINAL_ENV,
      DATABASE_URL: "file:./test.db",
      ADMIN_SESSION_SECRET: "unit-test-session-secret-32-chars-min",
      ADMIN_GITHUB_LOGIN: "ilkay-alti",
      GITHUB_CLIENT_ID: "test-gh-client-id",
      GITHUB_CLIENT_SECRET: "test-gh-client-secret",
      NEXT_PUBLIC_SITE_URL: "http://localhost:3100",
    };
  });

  afterEach(() => {
    process.env = { ...ORIGINAL_ENV };
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("redirects to GitHub authorize URL and sets OAuth state cookie", async () => {
    const res = await AuthGithubRoute.GET();
    expect(res.status).toBe(307);
    const location = res.headers.get("location") || "";
    expect(location).toContain("https://github.com/login/oauth/authorize");
    expect(location).toContain("client_id=test-gh-client-id");
    expect(res.cookies.get(OAUTH_STATE_COOKIE)?.value).toBeTruthy();

    // Missing config redirects to login error using canonical siteUrl
    delete process.env.GITHUB_CLIENT_SECRET;
    const errRes = await AuthGithubRoute.GET();
    expect(errRes.headers.get("location")).toBe(
      "http://localhost:3100/admin/login?error=oauth_not_configured"
    );
  });

  it("rejects invalid CSRF state on callback", async () => {
    testCookieJar.set(OAUTH_STATE_COOKIE, "expected-state");
    const res = await AuthCallbackRoute.GET(
      new Request("http://localhost:3100/api/auth/github/callback?code=abc&state=wrong-state")
    );
    expect(res.headers.get("location")).toContain("error=invalid_state");
  });

  it("blocks unauthorized GitHub login on callback (forbidden_user)", async () => {
    testCookieJar.set(OAUTH_STATE_COOKIE, "good-state");
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(new Response(JSON.stringify({ access_token: "tok" }), { status: 200 }))
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ login: "random-stranger", name: "Stranger" }), {
            status: 200,
          })
        )
    );

    const res = await AuthCallbackRoute.GET(
      new Request("http://localhost:3100/api/auth/github/callback?code=abc&state=good-state")
    );
    expect(res.headers.get("location")).toContain("error=forbidden_user");
    expect(res.cookies.get(ADMIN_COOKIE_NAME)?.value).toBeUndefined();
  });

  it("issues signed admin cookie for ilkay-alti and clears it on logout", async () => {
    testCookieJar.set(OAUTH_STATE_COOKIE, "valid-state");
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(new Response(JSON.stringify({ access_token: "gho_ok" }), { status: 200 }))
        .mockResolvedValueOnce(
          new Response(
            JSON.stringify({
              login: "ilkay-alti",
              name: "İlkay",
              avatar_url: "https://avatars.githubusercontent.com/u/1",
            }),
            { status: 200 }
          )
        )
    );

    // Simulate Docker standalone behind reverse proxy (internal request.url is 0.0.0.0:3000)
    const res = await AuthCallbackRoute.GET(
      new Request("http://0.0.0.0:3000/api/auth/github/callback?code=ok&state=valid-state")
    );
    expect(res.headers.get("location")).toBe("http://localhost:3100/admin");
    expect(res.cookies.get(ADMIN_COOKIE_NAME)?.value).toContain(".");

    const logoutRes = await AuthLogoutRoute.POST();
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.cookies.get(ADMIN_COOKIE_NAME)?.maxAge).toBe(0);
  });
});
