import { describe, expect, it } from "vitest";
import {
  adminInquiryUpdateSchema,
  adminProjectSchema,
  adminServiceSchema,
  adminSiteProfileSchema,
  adminTagSchema,
} from "@/lib/admin-schemas";
import { contactPayloadSchema, localizeContactIssue } from "@/lib/contact-schema";

describe("Admin Zod Schemas", () => {
  it("validates valid admin project and rejects bad slug", () => {
    const valid = adminProjectSchema.safeParse({
      slug: "aegis-router-v2",
      serialCode: "MOD-09",
      name: "Aegis Router v2",
      category: "AI",
      status: "PROD",
      year: 2026,
      summaryTr: "Türkçe proje özeti örneği.",
      summaryEn: "English project summary example.",
      headlineLabelTr: "GECİKME",
      headlineLabelEn: "LATENCY",
      headlineValue: "14ms",
      tagIds: ["tag-1"],
    });
    expect(valid.success).toBe(true);

    const invalid = adminProjectSchema.safeParse({
      slug: "Bad Slug!",
      serialCode: "M",
      name: "X",
      category: "INVALID",
      year: 2026,
      summaryTr: "a",
      summaryEn: "b",
      headlineLabelTr: "",
      headlineLabelEn: "",
      headlineValue: "",
    });
    expect(invalid.success).toBe(false);
  });

  it("validates tech tag, service package, inquiry update, and site profile schemas", () => {
    expect(
      adminTagSchema.safeParse({
        name: "Prisma",
        code: "J-16",
        group: "backendAi",
        spec: "ORM · SQLite",
      }).success
    ).toBe(true);
    expect(
      adminTagSchema.safeParse({
        name: "",
        code: "J-16",
        group: "unknown",
      }).success
    ).toBe(false);

    expect(
      adminServiceSchema.safeParse({
        slug: "pkg-audit",
        code: "PKG.04",
        nameTr: "Mimari Denetim",
        nameEn: "Architecture Audit",
        taglineTr: "Kod ve performans analizi.",
        taglineEn: "Code and performance review.",
        priceGuideTr: "$2K+",
        priceGuideEn: "$2K+",
        turnaroundTr: "1 HAFTA",
        turnaroundEn: "1 WEEK",
        deliverables: [{ tr: "Rapor", en: "Report" }],
      }).success
    ).toBe(true);

    expect(
      adminServiceSchema.safeParse({
        slug: "BAD",
        code: "P",
        nameTr: "A",
        nameEn: "B",
        taglineTr: "ok",
        taglineEn: "ok",
        priceGuideTr: "",
        priceGuideEn: "",
        turnaroundTr: "",
        turnaroundEn: "",
        deliverables: [],
      }).success
    ).toBe(false);

    expect(
      adminInquiryUpdateSchema.safeParse({ status: "WON", adminNote: "Signed!" }).success
    ).toBe(true);
    expect(
      adminInquiryUpdateSchema.safeParse({ status: "BOGUS" }).success
    ).toBe(false);

    expect(
      adminSiteProfileSchema.safeParse({
        fullName: "İlkay",
        monogram: "IK",
        githubUsername: "ilkay-alti",
        roleTr: "Full-Stack Geliştirici",
        roleEn: "Full-Stack Engineer",
        taglineTr: "Üretim odaklı sistem mühendisliği.",
        taglineEn: "Production-grade systems engineering.",
        locationTr: "İstanbul",
        locationEn: "Istanbul",
        availabilityTr: "MÜSAİT",
        availabilityEn: "AVAILABLE",
        email: "hello@ilkay.dev",
        defaultEdition: "newyear-2027",
      }).success
    ).toBe(true);
    expect(
      adminSiteProfileSchema.safeParse({ email: "not-an-email" }).success
    ).toBe(false);
  });
});

describe("Contact Payload Schema & Localization", () => {
  it("accepts valid contact brief and rejects honeypot spam", () => {
    const ok = contactPayloadSchema.safeParse({
      name: "Ada Lovelace",
      email: "ada@example.com",
      packageId: "pkg-ai-system",
      budget: "$10K – $20K",
      message: "Need an AI routing service built with Next.js.",
      locale: "en",
      website: "",
    });
    expect(ok.success).toBe(true);

    const spam = contactPayloadSchema.safeParse({
      name: "Bot",
      email: "bot@spam.test",
      message: "Buy cheap links right now please!",
      website: "https://spam.example",
    });
    expect(spam.success).toBe(false);
  });

  it("localizes validation issues in both TR and EN", () => {
    expect(localizeContactIssue(undefined, "tr")).toContain("Form alanlarını");
    expect(localizeContactIssue(undefined, "en")).toContain("Please verify");
    expect(localizeContactIssue({ path: ["name"], message: "Too short" }, "en")).toBe(
      "Too short"
    );
    expect(localizeContactIssue({ path: ["name"], message: "x" }, "tr")).toContain(
      "Ad soyad"
    );
    expect(localizeContactIssue({ path: ["email"], message: "x" }, "tr")).toContain(
      "e-posta"
    );
    expect(localizeContactIssue({ path: ["message"], message: "x" }, "tr")).toContain(
      "Proje kapsamı"
    );
    expect(localizeContactIssue({ path: ["other"], message: "x" }, "tr")).toContain(
      "Form alanlarını"
    );
  });
});
