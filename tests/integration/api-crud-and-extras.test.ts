import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ADMIN_COOKIE_NAME, createSessionCookieValue } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { resetTestDb, testCookieJar } from "../setup/integration-setup";

import * as ContactRoute from "@/app/api/contact/route";
import * as HealthRoute from "@/app/api/health/route";
import * as LlmsRoute from "@/app/llms.txt/route";
import * as TagsRoute from "@/app/api/admin/tags/route";
import * as TagIdRoute from "@/app/api/admin/tags/[id]/route";
import * as ProjectsRoute from "@/app/api/admin/projects/route";
import * as ProjectIdRoute from "@/app/api/admin/projects/[id]/route";
import * as SyncStarsRoute from "@/app/api/admin/projects/sync-stars/route";
import * as ServicesRoute from "@/app/api/admin/services/route";
import * as ServiceIdRoute from "@/app/api/admin/services/[id]/route";
import * as InquiriesRoute from "@/app/api/admin/inquiries/route";
import * as InquiryIdRoute from "@/app/api/admin/inquiries/[id]/route";
import * as SettingsRoute from "@/app/api/admin/settings/route";
import * as UploadRoute from "@/app/api/admin/upload/route";
import * as BackupRoute from "@/app/api/admin/backup/route";

function setAdminSession() {
  const cookie = createSessionCookieValue({
    login: "ilkay-alti",
    name: "İlkay",
    avatarUrl: "",
    accessToken: "gho_test_token",
  });
  testCookieJar.set(ADMIN_COOKIE_NAME, cookie);
}

describe("Authenticated Admin API CRUD, Extras & Public Routes", () => {
  const createdUploads: string[] = [];

  beforeEach(async () => {
    await resetTestDb();
    testCookieJar.clear();
    setAdminSession();
  });

  afterEach(() => {
    for (const urlPath of createdUploads.splice(0)) {
      const fullPath = path.join(process.cwd(), "public", urlPath.replace(/^\/+/, ""));
      if (fs.existsSync(fullPath)) fs.rmSync(fullPath, { force: true });
    }
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("handles Tags CRUD and cascades rename into linked projects", async () => {
    const createRes = await TagsRoute.POST(
      new Request("http://localhost:3100/api/admin/tags", {
        method: "POST",
        body: JSON.stringify({
          name: "ThreeJS",
          code: "J-03",
          group: "frontend3d",
          spec: "WebGL",
          showInPatchBay: true,
          sortOrder: 3,
        }),
      })
    );
    expect(createRes.status).toBe(201);
    const { tag } = await createRes.json();

    // Link a project
    const projRes = await ProjectsRoute.POST(
      new Request("http://localhost:3100/api/admin/projects", {
        method: "POST",
        body: JSON.stringify({
          slug: "voxel-demo",
          serialCode: "MOD-10",
          name: "Voxel Demo",
          category: "3D",
          status: "PROD",
          year: 2026,
          summaryTr: "3D voxel telemetri testi.",
          summaryEn: "3D voxel telemetry test.",
          headlineLabelTr: "FPS",
          headlineLabelEn: "FPS",
          headlineValue: "60",
          tagIds: [tag.id],
        }),
      })
    );
    expect(projRes.status).toBe(201);

    // Rename tag
    const renameRes = await TagIdRoute.PATCH(
      new Request(`http://localhost:3100/api/admin/tags/${tag.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          name: "Three.js",
          code: "J-03",
          group: "frontend3d",
          spec: "Instanced",
          showInPatchBay: true,
          sortOrder: 3,
        }),
      }),
      { params: Promise.resolve({ id: tag.id }) }
    );
    expect(renameRes.status).toBe(200);

    const listRes = await ProjectsRoute.GET();
    const { projects } = await listRes.json();
    expect(projects[0].tags[0].tag.name).toBe("Three.js");

    // Delete tag
    const delRes = await TagIdRoute.DELETE(
      new Request(`http://localhost:3100/api/admin/tags/${tag.id}`),
      { params: Promise.resolve({ id: tag.id }) }
    );
    expect(delRes.status).toBe(200);
  });

  it("handles Projects CRUD, duplicate slug 409, and sync-stars", async () => {
    const body = {
      slug: "aegis-router",
      serialCode: "MOD-01",
      name: "Aegis Router",
      featured: true,
      published: true,
      category: "AI",
      status: "PROD",
      year: 2026,
      githubRepoFullName: "ilkay-alti/aegis-router",
      summaryTr: "AI yönlendirme motoru özeti.",
      summaryEn: "AI routing engine summary.",
      headlineLabelTr: "GECİKME",
      headlineLabelEn: "LATENCY",
      headlineValue: "14ms",
      tagIds: [],
    };

    const first = await ProjectsRoute.POST(
      new Request("http://localhost:3100/api/admin/projects", {
        method: "POST",
        body: JSON.stringify(body),
      })
    );
    expect(first.status).toBe(201);
    const { project } = await first.json();

    const dup = await ProjectsRoute.POST(
      new Request("http://localhost:3100/api/admin/projects", {
        method: "POST",
        body: JSON.stringify(body),
      })
    );
    expect(dup.status).toBe(409);

    const getOne = await ProjectIdRoute.GET(
      new Request(`http://localhost:3100/api/admin/projects/${project.id}`),
      { params: Promise.resolve({ id: project.id }) }
    );
    expect(getOne.status).toBe(200);

    const patchRes = await ProjectIdRoute.PATCH(
      new Request(`http://localhost:3100/api/admin/projects/${project.id}`, {
        method: "PATCH",
        body: JSON.stringify({ ...body, name: "Aegis Router Pro" }),
      }),
      { params: Promise.resolve({ id: project.id }) }
    );
    expect(patchRes.status).toBe(200);

    // Mock GitHub repo star sync (fetchGitHubRepositories expects array of repos)
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify([
            {
              id: 1,
              name: "aegis-router",
              full_name: "ilkay-alti/aegis-router",
              description: "AI router",
              html_url: "https://github.com/ilkay-alti/aegis-router",
              homepage: null,
              stargazers_count: 128,
              forks_count: 4,
              language: "TypeScript",
              topics: [],
              private: false,
              fork: false,
              pushed_at: "2026-12-01T00:00:00Z",
              updated_at: "2026-12-01T00:00:00Z",
            },
          ]),
          { status: 200 }
        )
      )
    );
    const syncRes = await SyncStarsRoute.POST();
    expect(syncRes.status).toBe(200);
    const syncJson = await syncRes.json();
    expect(syncJson.updatedCount).toBe(1);

    const refreshed = await prisma.project.findUnique({ where: { id: project.id } });
    expect(refreshed?.stars).toBe(128);

    const delRes = await ProjectIdRoute.DELETE(
      new Request(`http://localhost:3100/api/admin/projects/${project.id}`),
      { params: Promise.resolve({ id: project.id }) }
    );
    expect(delRes.status).toBe(200);
  });

  it("handles Service Packages CRUD (Extra #1)", async () => {
    const payload = {
      slug: "pkg-mvp-sprint",
      code: "PKG.01",
      nameTr: "MVP Sprint",
      nameEn: "MVP Sprint",
      taglineTr: "Hızlı prototipten canlıya.",
      taglineEn: "Prototype to production.",
      priceGuideTr: "$4K+",
      priceGuideEn: "$4K+",
      turnaroundTr: "2 HAFTA",
      turnaroundEn: "2 WEEKS",
      deliverables: [{ tr: "Next.js Uygulaması", en: "Next.js App" }],
    };

    const createRes = await ServicesRoute.POST(
      new Request("http://localhost:3100/api/admin/services", {
        method: "POST",
        body: JSON.stringify(payload),
      })
    );
    expect(createRes.status).toBe(201);
    const { service } = await createRes.json();

    const listRes = await ServicesRoute.GET();
    const { services } = await listRes.json();
    expect(services).toHaveLength(1);

    const patchRes = await ServiceIdRoute.PATCH(
      new Request(`http://localhost:3100/api/admin/services/${service.id}`, {
        method: "PATCH",
        body: JSON.stringify({ ...payload, priceGuideTr: "$5K+" }),
      }),
      { params: Promise.resolve({ id: service.id }) }
    );
    expect(patchRes.status).toBe(200);

    const delRes = await ServiceIdRoute.DELETE(
      new Request(`http://localhost:3100/api/admin/services/${service.id}`),
      { params: Promise.resolve({ id: service.id }) }
    );
    expect(delRes.status).toBe(200);
  });

  it("persists /api/contact briefs, drops honeypot spam, and manages CRM inquiries", async () => {
    // Honeypot silently dropped
    const spamRes = await ContactRoute.POST(
      new Request("http://localhost:3100/api/contact", {
        method: "POST",
        body: JSON.stringify({
          name: "Bot",
          email: "bot@test.com",
          message: "Long enough spam message for test.",
          website: "http://evil.bot",
        }),
      })
    );
    // Zod max(0) rejects honeypot with 400
    expect(spamRes.status).toBe(400);
    expect(await prisma.quoteInquiry.count()).toBe(0);

    // Valid inquiry
    const okRes = await ContactRoute.POST(
      new Request("http://localhost:3100/api/contact", {
        method: "POST",
        body: JSON.stringify({
          name: "Ada",
          email: "ada@example.com",
          packageId: "pkg-ai-system",
          budget: "$10K – $20K",
          message: "Need an end-to-end AI workflow console.",
          locale: "tr",
          website: "",
        }),
      })
    );
    expect(okRes.status).toBe(200);

    const listRes = await InquiriesRoute.GET();
    const { inquiries } = await listRes.json();
    expect(inquiries).toHaveLength(1);
    const id = inquiries[0].id;

    const patchRes = await InquiryIdRoute.PATCH(
      new Request(`http://localhost:3100/api/admin/inquiries/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "WON", adminNote: "Confirmed Q1" }),
      }),
      { params: Promise.resolve({ id }) }
    );
    expect(patchRes.status).toBe(200);

    const delRes = await InquiryIdRoute.DELETE(
      new Request(`http://localhost:3100/api/admin/inquiries/${id}`),
      { params: Promise.resolve({ id }) }
    );
    expect(delRes.status).toBe(200);
    expect(await prisma.quoteInquiry.count()).toBe(0);
  });

  it("handles site settings, dynamic /llms.txt, uploads (Extra #2 & #4), and backup round-trip (Extra #3)", async () => {
    const profilePayload = {
      fullName: "İlkay Kaya",
      monogram: "IK",
      githubUsername: "ilkay-alti",
      roleTr: "Full-Stack Mühendis",
      roleEn: "Full-Stack Engineer",
      taglineTr: "Üretim odaklı sistemler.",
      taglineEn: "Production systems.",
      locationTr: "İstanbul",
      locationEn: "Istanbul",
      availabilityTr: "MÜSAİT",
      availabilityEn: "AVAILABLE",
      email: "hello@ilkay.dev",
      githubUrl: "https://github.com/ilkay-alti",
      linkedinUrl: "",
      xUrl: "",
      defaultEdition: "standard",
      resumeUrl: "/uploads/resume.pdf",
    };

    const setRes = await SettingsRoute.PATCH(
      new Request("http://localhost:3100/api/admin/settings", {
        method: "PATCH",
        body: JSON.stringify(profilePayload),
      })
    );
    expect(setRes.status).toBe(200);

    const getSetRes = await SettingsRoute.GET();
    const { profile } = await getSetRes.json();
    expect(profile.defaultEdition).toBe("standard");

    // Health check endpoint reports connected DB
    const healthRes = await HealthRoute.GET();
    expect(healthRes.status).toBe(200);
    const healthJson = await healthRes.json();
    expect(healthJson.ok).toBe(true);
    expect(healthJson.status).toBe("SYS.OK");
    expect(healthJson.db).toBe("connected");

    // Dynamic /llms.txt reflects DB state & ILKAY.DEV branding
    const llmsRes = await LlmsRoute.GET();
    expect(llmsRes.status).toBe(200);
    const llmsText = await llmsRes.text();
    expect(llmsText).toContain("ILKAY.DEV");
    expect(llmsText).toContain("ilkay-alti");
    expect(llmsText).toContain("/sitemap.xml");

    // Valid PNG upload
    const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
    const imgFd = new FormData();
    imgFd.append("kind", "project");
    imgFd.append("file", new File([pngBytes], "cover.png", { type: "image/png" }));
    const imgRes = await UploadRoute.POST(
      new Request("http://localhost:3100/api/admin/upload", { method: "POST", body: imgFd })
    );
    expect(imgRes.status).toBe(200);
    const imgJson = await imgRes.json();
    expect(imgJson.url).toMatch(/^\/uploads\/projects\/proj-.*\.png$/);
    createdUploads.push(imgJson.url);

    // Valid PDF upload
    const pdfBytes = Buffer.from("%PDF-1.4\n%fake-pdf\n");
    const pdfFd = new FormData();
    pdfFd.append("kind", "resume");
    pdfFd.append("file", new File([pdfBytes], "cv.pdf", { type: "application/pdf" }));
    const pdfRes = await UploadRoute.POST(
      new Request("http://localhost:3100/api/admin/upload", { method: "POST", body: pdfFd })
    );
    expect(pdfRes.status).toBe(200);
    const pdfJson = await pdfRes.json();
    expect(pdfJson.url).toMatch(/^\/uploads\/resume-.*\.pdf$/);
    createdUploads.push(pdfJson.url);

    // Spoofed file rejected
    const badFd = new FormData();
    badFd.append("kind", "resume");
    badFd.append("file", new File([Buffer.from("NOT_A_PDF")], "evil.pdf", { type: "application/pdf" }));
    const badRes = await UploadRoute.POST(
      new Request("http://localhost:3100/api/admin/upload", { method: "POST", body: badFd })
    );
    expect(badRes.status).toBe(400);

    // Backup export + transactional restore round-trip
    await TagsRoute.POST(
      new Request("http://localhost:3100/api/admin/tags", {
        method: "POST",
        body: JSON.stringify({
          name: "Docker",
          code: "J-15",
          group: "infraOps",
          spec: "Containers",
          showInPatchBay: true,
          sortOrder: 15,
        }),
      })
    );

    const exportRes = await BackupRoute.GET();
    expect(exportRes.status).toBe(200);
    const backupData = await exportRes.json();
    expect(backupData.schemaVersion).toBe(1);
    expect(backupData.tags).toHaveLength(1);

    await resetTestDb();
    expect(await prisma.techTag.count()).toBe(0);

    const restoreRes = await BackupRoute.POST(
      new Request("http://localhost:3100/api/admin/backup", {
        method: "POST",
        body: JSON.stringify(backupData),
      })
    );
    expect(restoreRes.status).toBe(200);
    const restored = await restoreRes.json();
    expect(restored.restored.tags).toBe(1);
    expect(await prisma.techTag.count()).toBe(1);

    // Invalid backup payload rejected
    const badBackup = await BackupRoute.POST(
      new Request("http://localhost:3100/api/admin/backup", {
        method: "POST",
        body: JSON.stringify({ nope: true }),
      })
    );
    expect(badBackup.status).toBe(400);
  });
});
