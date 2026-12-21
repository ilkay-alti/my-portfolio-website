import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  buildHomeJsonLd,
  buildProjectJsonLd,
  getCanonicalBaseUrl,
  serializeJsonLd,
  toAsciiName,
} from "@/lib/seo";
import { DEFAULT_SITE_PROFILE } from "@/lib/portfolio-types";
import { PORTFOLIO_PROJECTS } from "@/data/projects";
import { STACK_SOCKETS } from "@/data/stack";
import robots from "@/app/robots";
import manifest from "@/app/manifest";

describe("SEO & Entity Disambiguation Helpers", () => {
  const ORIGINAL_URL = process.env.NEXT_PUBLIC_SITE_URL;

  afterEach(() => {
    if (ORIGINAL_URL === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
    else process.env.NEXT_PUBLIC_SITE_URL = ORIGINAL_URL;
  });

  it("transliterates Turkish characters to ASCII for alternateName matching", () => {
    expect(toAsciiName("İlkay Altınışık")).toBe("Ilkay Altinisik");
    expect(toAsciiName("ÇĞİÖŞÜçğıöşü")).toBe("CGIOSUcgiosu");
  });

  it("resolves canonical base URL cleanly without trailing slash", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://ilkayaltinisik.com///";
    expect(getCanonicalBaseUrl()).toBe("https://ilkayaltinisik.com");
  });

  it("builds valid WebSite + ProfilePage + Person JSON-LD graph", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://ilkayaltinisik.com";
    const projects = PORTFOLIO_PROJECTS.map((p, idx) => ({
      ...p,
      id: p.slug,
      published: true,
      sortOrder: idx + 1,
      tagIds: [],
    }));
    const tags = STACK_SOCKETS.map((s, idx) => ({
      ...s,
      id: s.code,
      showInPatchBay: true,
      sortOrder: idx + 1,
      projectCount: 1,
    }));

    const ld = buildHomeJsonLd(DEFAULT_SITE_PROFILE, projects, tags);
    expect(ld["@context"]).toBe("https://schema.org");
    expect(ld["@graph"]).toHaveLength(3);

    const person = ld["@graph"].find((n) => n["@type"] === "Person") as {
      name: string;
      alternateName: string[];
      sameAs: string[];
      knowsAbout: string[];
    };
    expect(person.name).toBe("İlkay Altınışık");
    expect(person.alternateName).toContain("Ilkay Altinisik");
    expect(person.alternateName).toContain("ilkay-alti");
    expect(person.sameAs).toContain("https://github.com/ilkay-alti");
    expect(person.knowsAbout).toContain("Next.js");

    const profilePage = ld["@graph"].find((n) => n["@type"] === "ProfilePage") as {
      hasPart: Array<{ url: string }>;
    };
    expect(profilePage.hasPart.length).toBe(projects.length);
  });

  it("builds SoftwareSourceCode / CreativeWork + BreadcrumbList JSON-LD for projects", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://ilkayaltinisik.com";
    const withRepo = {
      ...PORTFOLIO_PROJECTS[0],
      id: "p1",
      published: true,
      sortOrder: 1,
      tagIds: [],
    };
    const withoutRepo = {
      ...withRepo,
      repoUrl: undefined,
    };

    const ldRepo = buildProjectJsonLd(DEFAULT_SITE_PROFILE, withRepo);
    expect((ldRepo["@graph"][0] as { "@type": string })["@type"]).toBe(
      "SoftwareSourceCode"
    );
    expect((ldRepo["@graph"][1] as { "@type": string })["@type"]).toBe(
      "BreadcrumbList"
    );

    const ldWork = buildProjectJsonLd(DEFAULT_SITE_PROFILE, withoutRepo);
    expect((ldWork["@graph"][0] as { "@type": string })["@type"]).toBe(
      "CreativeWork"
    );
  });

  it("escapes '<' inside serialized JSON-LD to prevent script breakout", () => {
    const out = serializeJsonLd({ text: "</script><script>alert(1)</script>" });
    expect(out).not.toContain("</script>");
    expect(out).toContain("\\u003c/script>");
  });

  it("generates robots.txt rules disallowing /admin and /api/ with sitemap link", () => {
    process.env.NEXT_PUBLIC_SITE_URL = "https://ilkayaltinisik.com";
    const res = robots();
    expect(res.sitemap).toBe("https://ilkayaltinisik.com/sitemap.xml");
    const rule = Array.isArray(res.rules) ? res.rules[0] : res.rules;
    expect(rule.disallow).toContain("/admin");
    expect(rule.disallow).toContain("/api/");
  });

  it("generates web manifest and keeps SQLite / PostgreSQL Prisma schemas in exact model parity", () => {
    const mf = manifest();
    expect(mf.short_name).toBe("ILKAY.DEV");
    expect(mf.theme_color).toBe("#141518");
    expect(mf.start_url).toBe("/");

    const extractModels = (filePath: string) => {
      const content = fs.readFileSync(filePath, "utf8");
      const matches = content.match(/model\s+\w+\s*\{[\s\S]*?\n\}/g) ?? [];
      return matches.map((m) => m.trim());
    };

    const sqliteModels = extractModels(path.resolve(process.cwd(), "prisma/schema.prisma"));
    const pgModels = extractModels(
      path.resolve(process.cwd(), "prisma/schema.postgresql.prisma")
    );
    expect(pgModels.length).toBeGreaterThan(0);
    expect(pgModels).toEqual(sqliteModels);
  });
});
