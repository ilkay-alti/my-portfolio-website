import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AdminShell } from "@/components/admin/AdminShell";
import { AdminOverviewClient } from "@/components/admin/AdminOverviewClient";
import { AdminProjectsClient, type AdminProjectRow } from "@/components/admin/AdminProjectsClient";
import { ProjectEditorClient, type ProjectEditorInitial } from "@/components/admin/ProjectEditorClient";
import { TagManagerClient, type AdminTagRow } from "@/components/admin/TagManagerClient";
import { ServicesManagerClient, type AdminServiceRow } from "@/components/admin/ServicesManagerClient";
import { InquiriesClient, type AdminInquiryRow } from "@/components/admin/InquiriesClient";
import { SettingsBackupClient } from "@/components/admin/SettingsBackupClient";
import { GitHubAutoSyncPanel } from "@/components/admin/GitHubAutoSyncPanel";
import {
  DEFAULT_AUTO_SYNC_CONFIG,
  EMPTY_AUTO_SYNC_STATE,
} from "@/lib/github-auto-sync";
import { DEFAULT_SITE_PROFILE } from "@/lib/portfolio-types";
import type { GitHubTelemetry } from "@/lib/telemetry";

const SAMPLE_TELEMETRY: GitHubTelemetry = {
  schemaVersion: 1,
  source: "seed",
  username: "ilkay-alti",
  generatedAt: "2026-12-19T12:00:00Z",
  grid: { cols: 53, rows: 7, layout: "row-major-53x7" },
  summary: {
    totalContributions: 900,
    totalCommits: 700,
    totalReviews: 140,
    totalPRs: 60,
    activeDays: 190,
    longestStreak: 22,
    currentStreak: 6,
    reviewRatio: 0.155,
  },
  pinnedRepos: [],
  days: [],
};

describe("Admin Console UI Components", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ ok: true, repos: [], tags: [], projects: [], services: [], summary: SAMPLE_TELEMETRY.summary, generatedAt: SAMPLE_TELEMETRY.generatedAt, source: "github-graphql" }), { status: 200 }))
    );
  });

  it("AdminShell renders navigation, inquiry badge, and logs out", async () => {
    render(
      <AdminShell login="ilkay-alti" name="İlkay" avatarUrl="" newInquiryCount={3}>
        <div>INNER</div>
      </AdminShell>
    );
    expect(screen.getByText("@ilkay-alti (İlkay)")).toBeInTheDocument();
    expect(screen.getByText("INNER")).toBeInTheDocument();
    expect(screen.getByText("3")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /ÇIKIŞ/i }));
    await waitFor(() =>
      expect(global.fetch).toHaveBeenCalledWith("/api/auth/logout", { method: "POST" })
    );
  });

  it("AdminOverviewClient triggers GitHub telemetry sync", async () => {
    render(
      <AdminOverviewClient
        stats={{
          totalProjects: 8,
          publishedProjects: 8,
          featuredProjects: 4,
          totalTags: 15,
          totalServices: 3,
          newInquiries: 1,
          totalInquiries: 2,
        }}
        githubUsername="ilkay-alti"
        initialTelemetry={SAMPLE_TELEMETRY}
        recentInquiries={[]}
      />
    );

    const syncBtn = screen.getByRole("button", { name: /Şimdi Çek|Senkronla/i });
    fireEvent.click(syncBtn);
    await waitFor(() =>
      expect(global.fetch).toHaveBeenCalledWith("/api/admin/github/sync", { method: "POST" })
    );
  });

  it("AdminProjectsClient filters list and switches to GitHub Importer tab", async () => {
    const user = userEvent.setup();
    const initialProjects: AdminProjectRow[] = [
      {
        id: "p1",
        slug: "alpha-ai",
        serialCode: "MOD-01",
        name: "Alpha AI",
        featured: true,
        published: true,
        sortOrder: 1,
        category: "AI",
        status: "PROD",
        year: 2026,
        stars: 12,
        impactScore: 95,
        githubRepoFullName: "ilkay-alti/alpha-ai",
        tagNames: ["Next.js"],
      },
      {
        id: "p2",
        slug: "beta-iot",
        serialCode: "MOD-02",
        name: "Beta IoT",
        featured: false,
        published: true,
        sortOrder: 2,
        category: "ESP32/IoT",
        status: "LTS",
        year: 2025,
        stars: 5,
        impactScore: 80,
        githubRepoFullName: null,
        tagNames: ["ESP32-S3"],
      },
    ];

    render(<AdminProjectsClient initialProjects={initialProjects} />);
    expect(screen.getByText("Alpha AI")).toBeInTheDocument();
    expect(screen.getByText("Beta IoT")).toBeInTheDocument();

    await user.type(screen.getByPlaceholderText(/Proje|ara/i), "Beta");
    expect(screen.queryByText("Alpha AI")).not.toBeInTheDocument();
    expect(screen.getByText("Beta IoT")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /REPO İÇE AKTAR/i }));
    await waitFor(() =>
      expect(global.fetch).toHaveBeenCalledWith("/api/admin/github/repos")
    );
  });

  it("ProjectEditorClient submits project form to /api/admin/projects", async () => {
    const initial: ProjectEditorInitial = {
      slug: "new-mod",
      serialCode: "MOD-09",
      name: "New Module",
      featured: false,
      published: true,
      sortOrder: 9,
      category: "AI",
      status: "PROD",
      year: 2026,
      impactScore: 50,
      stars: 0,
      githubRepoFullName: "",
      repoUrl: "",
      liveUrl: "",
      coverImageUrl: "",
      summaryTr: "Yeni proje özeti TR.",
      summaryEn: "New project summary EN.",
      headlineLabelTr: "HIZ",
      headlineLabelEn: "SPEED",
      headlineValue: "10ms",
      tagIds: [],
      caseStudy: {
        problem: { tr: "", en: "" },
        constraints: [],
        architecture: [],
        telemetry: [],
        outcomes: [],
      },
    };

    render(
      <ProjectEditorClient
        initial={initial}
        availableTags={[{ id: "t1", name: "Next.js", code: "J-01", group: "frontend3d" }]}
      />
    );

    expect(screen.getByDisplayValue("New Module")).toBeInTheDocument();
    const saveBtns = screen.getAllByRole("button", { name: /KAYDET/i });
    fireEvent.click(saveBtns[0]);

    await waitFor(() =>
      expect(global.fetch).toHaveBeenCalledWith(
        "/api/admin/projects",
        expect.objectContaining({ method: "POST" })
      )
    );
  });

  it("TagManagerClient, ServicesManagerClient, InquiriesClient, and SettingsBackupClient render and save", async () => {
    const tags: AdminTagRow[] = [
      {
        id: "t1",
        name: "PostgreSQL",
        code: "J-09",
        group: "backendAi",
        spec: "pgvector",
        showInPatchBay: true,
        sortOrder: 9,
        linkedProjects: [],
      },
    ];
    const services: AdminServiceRow[] = [
      {
        id: "s1",
        slug: "pkg-mvp",
        code: "PKG.01",
        nameTr: "MVP Sprint",
        nameEn: "MVP Sprint",
        taglineTr: "Kısa açıklama TR",
        taglineEn: "Short desc EN",
        priceGuideTr: "$4K+",
        priceGuideEn: "$4K+",
        turnaroundTr: "2 HAFTA",
        turnaroundEn: "2 WEEKS",
        highlighted: true,
        published: true,
        sortOrder: 1,
        deliverables: [{ tr: "Kod", en: "Code" }],
      },
    ];
    const inquiries: AdminInquiryRow[] = [
      {
        id: "q1",
        dispatchId: "MF-123",
        name: "Deniz",
        email: "deniz@example.com",
        packageId: "pkg-mvp",
        budget: "$5K – $10K",
        message: "Build a dashboard.",
        locale: "tr",
        status: "NEW",
        adminNote: "",
        createdAt: "2026-12-19T12:00:00Z",
      },
    ];

    render(
      <>
        <TagManagerClient initialTags={tags} />
        <ServicesManagerClient initialServices={services} />
        <InquiriesClient initialInquiries={inquiries} />
        <SettingsBackupClient
          initialProfile={{ ...DEFAULT_SITE_PROFILE, resumeUrl: "/uploads/cv.pdf" }}
          dbCounts={{ projects: 8, tags: 15, services: 3, inquiries: 1 }}
        />
      </>
    );

    expect(screen.getByText("PostgreSQL")).toBeInTheDocument();
    expect(screen.getByText("PKG.01")).toBeInTheDocument();
    expect(screen.getByText("MF-123")).toBeInTheDocument();
    expect(screen.getByText("/uploads/cv.pdf")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /DURUMU & NOTU KAYDET/i }));
    await waitFor(() =>
      expect(global.fetch).toHaveBeenCalledWith(
        "/api/admin/inquiries/q1",
        expect.objectContaining({ method: "PATCH" })
      )
    );

    fireEvent.click(screen.getByRole("button", { name: /PROFİLİ KAYDET/i }));
    await waitFor(() =>
      expect(global.fetch).toHaveBeenCalledWith(
        "/api/admin/settings",
        expect.objectContaining({ method: "PATCH" })
      )
    );
  });

  it("GitHubAutoSyncPanel saves schedule settings, adds ignored repo, and triggers manual sync", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            ok: true,
            config: DEFAULT_AUTO_SYNC_CONFIG,
            state: EMPTY_AUTO_SYNC_STATE,
            nextRunAt: "2026-12-30T01:00:00.000Z",
            entry: {
              createdCount: 1,
              updatedCount: 2,
              skippedCount: 0,
            },
          }),
          { status: 200 }
        )
      )
    );

    render(
      <GitHubAutoSyncPanel
        initialConfig={DEFAULT_AUTO_SYNC_CONFIG}
        initialState={EMPTY_AUTO_SYNC_STATE}
        initialNextRunAt="2026-12-30T01:00:00.000Z"
        capabilities={{ hasPatToken: true, hasCronSecret: false, hasWebhookSecret: false }}
      />
    );

    expect(screen.getByText(/GÜNLÜK OTOMATİK SENKRON/i)).toBeInTheDocument();

    await user.type(
      screen.getByPlaceholderText(/my-portfolio-website/i),
      "ilkay-alti/my-portfolio-website"
    );
    await user.click(screen.getByRole("button", { name: /YOKSAYILANLARA EKLE/i }));
    expect(screen.getByText("ilkay-alti/my-portfolio-website")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /AYARLARI KAYDET/i }));
    await waitFor(() =>
      expect(global.fetch).toHaveBeenCalledWith(
        "/api/admin/github/auto-sync",
        expect.objectContaining({ method: "PATCH" })
      )
    );

    await user.click(screen.getByRole("button", { name: /ŞİMDİ TAM SENKRON ÇALIŞTIR/i }));
    await waitFor(() =>
      expect(global.fetch).toHaveBeenCalledWith(
        "/api/admin/github/auto-sync",
        expect.objectContaining({ method: "POST" })
      )
    );
  });
});
