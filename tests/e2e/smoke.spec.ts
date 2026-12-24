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

  test("light mode meets WCAG AA/AAA contrast across both editions and signals", async ({
    page,
  }) => {
    await page.goto("/", { waitUntil: "networkidle" });

    const combos = [
      { edition: "newyear-2027", signal: "orange" },
      { edition: "newyear-2027", signal: "green" },
      { edition: "standard", signal: "orange" },
      { edition: "standard", signal: "green" },
    ] as const;

    for (const combo of combos) {
      const ratios = await page.evaluate(({ edition, signal }) => {
        const root = document.documentElement;
        root.setAttribute("data-theme", "light");
        root.setAttribute("data-edition", edition);
        root.setAttribute("data-signal", signal);

        const parseColor = (raw: string): [number, number, number, number] => {
          const v = raw.trim();
          if (v.startsWith("#")) {
            const hex = v.slice(1);
            const full =
              hex.length === 3
                ? hex
                    .split("")
                    .map((c) => c + c)
                    .join("")
                : hex;
            return [
              parseInt(full.slice(0, 2), 16),
              parseInt(full.slice(2, 4), 16),
              parseInt(full.slice(4, 6), 16),
              1,
            ];
          }
          const m = v.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?\s*\)/i);
          if (!m) throw new Error(`Unsupported color: ${raw}`);
          return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] !== undefined ? Number(m[4]) : 1];
        };

        const composite = (
          fg: [number, number, number, number],
          bg: [number, number, number] | [number, number, number, number]
        ): [number, number, number] => {
          const a = fg[3];
          return [
            fg[0] * a + bg[0] * (1 - a),
            fg[1] * a + bg[1] * (1 - a),
            fg[2] * a + bg[2] * (1 - a),
          ];
        };

        const luminance = ([r, g, b]: [number, number, number]): number => {
          const lin = (c: number) => {
            const s = c / 255;
            return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
          };
          return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
        };

        const contrast = (c1: [number, number, number], c2: [number, number, number]) => {
          const l1 = luminance(c1);
          const l2 = luminance(c2);
          return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
        };

        const cs = getComputedStyle(root);
        const bg = parseColor(cs.getPropertyValue("--bg"));
        const surface = composite(parseColor(cs.getPropertyValue("--surface")), bg);
        const text = composite(parseColor(cs.getPropertyValue("--text")), surface);
        const textMuted = composite(parseColor(cs.getPropertyValue("--text-muted")), surface);
        const signalCol = composite(parseColor(cs.getPropertyValue("--signal")), surface);
        const signalContrast = composite(
          parseColor(cs.getPropertyValue("--signal-contrast")),
          [signalCol[0], signalCol[1], signalCol[2], 1]
        );
        const signalReview = composite(parseColor(cs.getPropertyValue("--signal-review")), surface);
        const signalPr = composite(parseColor(cs.getPropertyValue("--signal-pr")), surface);
        const statusDanger = composite(parseColor(cs.getPropertyValue("--status-danger")), surface);

        return {
          textOnSurface: contrast(text, surface),
          mutedOnSurface: contrast(textMuted, surface),
          signalOnSurface: contrast(signalCol, surface),
          signalContrastOnSignal: contrast(signalContrast, signalCol),
          reviewOnSurface: contrast(signalReview, surface),
          prOnSurface: contrast(signalPr, surface),
          dangerOnSurface: contrast(statusDanger, surface),
        };
      }, combo);

      const label = `${combo.edition}/${combo.signal}`;
      expect(ratios.textOnSurface, `${label} --text`).toBeGreaterThanOrEqual(7.0);
      expect(ratios.mutedOnSurface, `${label} --text-muted`).toBeGreaterThanOrEqual(4.5);
      expect(ratios.signalOnSurface, `${label} --signal`).toBeGreaterThanOrEqual(4.5);
      expect(ratios.signalContrastOnSignal, `${label} --signal-contrast`).toBeGreaterThanOrEqual(4.5);
      expect(ratios.reviewOnSurface, `${label} --signal-review`).toBeGreaterThanOrEqual(4.5);
      expect(ratios.prOnSurface, `${label} --signal-pr`).toBeGreaterThanOrEqual(4.5);
      expect(ratios.dangerOnSurface, `${label} --status-danger`).toBeGreaterThanOrEqual(4.5);
    }
  });
});
