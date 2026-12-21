import { expect, test } from "@playwright/test";

test.describe("MatrixFolio E2E Smoke Suite", () => {
  test("home page renders cleanly on desktop & mobile with 0px overflow and decoupled CH.04/CH.05", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    const homeRes = await page.goto("/", { waitUntil: "networkidle" });
    expect(homeRes?.headers()["x-content-type-options"]).toBe("nosniff");
    await expect(page).toHaveTitle(/^İlkay Altınışık/);
    await expect(page.locator("#ch-01")).toBeVisible();
    await expect(page.locator("#ch-01")).toContainText("İlkay Altınışık");
    await expect(page.locator("#ch-01")).toContainText("@ilkay-alti");
    await expect(page.locator("#ch-01 a[aria-label='GitHub']")).toHaveAttribute(
      "rel",
      "me noreferrer"
    );
    const jsonLd = await page.locator('script[type="application/ld+json"]').first().textContent();
    expect(jsonLd).toContain('"@type":"Person"');
    expect(jsonLd).toContain("Ilkay Altinisik");
    await expect(page.locator("#ch-02")).toBeVisible();
    await expect(page.locator("#ch-03")).toBeVisible();
    await expect(page.locator("#ch-04")).toBeVisible();
    await expect(page.locator("#ch-05")).toBeVisible();
    await expect(page.locator("#ch-06")).toBeVisible();

    // Desktop horizontal overflow check
    const desktopOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(desktopOverflow).toBeLessThanOrEqual(0);

    // CH.05 Patch Bay click must NOT change CH.04 row count
    const beforeRows = await page.locator("#ch-04 tbody tr").count();
    await page.locator("#ch-05 button", { hasText: "Docker" }).click();
    const afterRows = await page.locator("#ch-04 tbody tr").count();
    expect(afterRows).toBe(beforeRows);

    // Cmd+K command palette lists /admin shortcut
    await page.keyboard.press("Control+k");
    await expect(page.getByText(/Admin Kontrol Paneli/i)).toBeVisible();
    await page.keyboard.press("Escape");

    // Mobile overflow check
    await page.setViewportSize({ width: 390, height: 844 });
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(mobileOverflow).toBeLessThanOrEqual(0);

    expect(errors).toEqual([]);
  });

  test("dynamic case study and /llms.txt respond HTTP 200", async ({ page, request }) => {
    const studyRes = await page.goto("/projects/freshrss-tweet-bot");
    expect(studyRes?.status()).toBe(200);
    await expect(page.getByRole("heading", { name: /FreshRssTweetBot/i })).toBeVisible();

    const llmsRes = await request.get("/llms.txt");
    expect(llmsRes.status()).toBe(200);
    expect(await llmsRes.text()).toContain("ilkay-alti");
  });

  test("admin route redirects logged-out users cleanly and API returns 401", async ({
    page,
    request,
  }) => {
    const apiRes = await request.get("/api/admin/projects");
    expect(apiRes.status()).toBe(401);

    await page.goto("/admin", { waitUntil: "networkidle" });
    expect(page.url()).toContain("/admin/login");
    await expect(page.getByText(/ADMIN\.00/i)).toBeVisible();

    const desktopOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(desktopOverflow).toBeLessThanOrEqual(0);

    await page.setViewportSize({ width: 390, height: 844 });
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(mobileOverflow).toBeLessThanOrEqual(0);

    const robotsMeta = await page.locator('meta[name="robots"]').getAttribute("content");
    expect(robotsMeta?.toLowerCase()).toContain("noindex");
    expect(robotsMeta?.toLowerCase()).toContain("nofollow");
  });

  test("robots.txt, sitemap.xml, and opengraph-image respond cleanly", async ({ request }) => {
    const robotsRes = await request.get("/robots.txt");
    expect(robotsRes.status()).toBe(200);
    const robotsTxt = await robotsRes.text();
    expect(robotsTxt).toContain("Disallow: /admin");
    expect(robotsTxt).toContain("Sitemap:");

    const sitemapRes = await request.get("/sitemap.xml");
    expect(sitemapRes.status()).toBe(200);
    const sitemapXml = await sitemapRes.text();
    expect(sitemapXml).toContain("/projects/freshrss-tweet-bot");

    const ogRes = await request.get("/opengraph-image");
    expect(ogRes.status()).toBe(200);
    expect(ogRes.headers()["content-type"]).toContain("image/png");

    const healthRes = await request.get("/api/health");
    expect(healthRes.status()).toBe(200);
    expect((await healthRes.json()).ok).toBe(true);

    const manifestRes = await request.get("/manifest.webmanifest");
    expect(manifestRes.status()).toBe(200);
    expect(await manifestRes.text()).toContain("ILKAY.DEV");
  });

  test("unknown route renders custom industrial 404 page", async ({ page }) => {
    const res = await page.goto("/olmayan-sayfa-404");
    expect(res?.status()).toBe(404);
    await expect(page.getByText(/ERR\.404/i)).toBeVisible();
  });
});
