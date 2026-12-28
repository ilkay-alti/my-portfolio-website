import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ConsoleProvider } from "@/components/providers/ConsoleProvider";
import { IdentityPanel } from "@/components/sections/IdentityPanel";
import { FeaturedModules } from "@/components/sections/FeaturedModules";
import { ProjectRepoTable } from "@/components/sections/ProjectRepoTable";
import { PatchBay } from "@/components/sections/PatchBay";
import { ServicesContact } from "@/components/sections/ServicesContact";
import { QuoteDrawer } from "@/components/layout/QuoteDrawer";
import { CommandConsole } from "@/components/layout/CommandConsole";
import { CaseStudyView } from "@/components/sections/CaseStudyView";
import { ConsoleFooter } from "@/components/layout/ConsoleFooter";
import { PORTFOLIO_PROJECTS } from "@/data/projects";
import { SERVICE_PACKAGES } from "@/data/services";
import { STACK_SOCKETS } from "@/data/stack";
import { DEFAULT_SITE_PROFILE } from "@/lib/portfolio-types";
import type { GitHubTelemetry } from "@/lib/telemetry";

const SAMPLE_TELEMETRY: GitHubTelemetry = {
  schemaVersion: 1,
  source: "seed",
  username: "ilkay-alti",
  generatedAt: "2026-12-19T12:00:00Z",
  grid: { cols: 53, rows: 7, layout: "row-major-53x7" },
  summary: {
    totalContributions: 1200,
    totalCommits: 900,
    totalReviews: 210,
    totalPRs: 90,
    activeDays: 240,
    longestStreak: 32,
    currentStreak: 9,
    reviewRatio: 0.175,
  },
  pinnedRepos: [],
  days: [],
};

function renderWithConsole(ui: React.ReactNode, initialEdition: "newyear-2027" | "standard" = "newyear-2027") {
  return render(
    <ConsoleProvider initialEdition={initialEdition}>{ui}</ConsoleProvider>
  );
}

describe("Public Portfolio Sections (CH.01–CH.06)", () => {
  it("IdentityPanel displays profile, toggles CV İNDİR button, cycles snow dial, and copies email", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    Object.assign(navigator, { clipboard: { writeText } });

    const { rerender } = renderWithConsole(
      <IdentityPanel
        telemetry={SAMPLE_TELEMETRY}
        profile={{ ...DEFAULT_SITE_PROFILE, resumeUrl: "" }}
        projectCount={8}
      />
    );

    expect(screen.getByText("@ilkay-alti")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /CV İNDİR/i })).not.toBeInTheDocument();

    // Cycle snow dial: -5°C -> -20°C -> 0°C
    const dial = screen.getByRole("button", { name: /Kar şiddeti/i });
    expect(dial).toHaveAttribute("data-snow-dial", "medium");
    fireEvent.click(dial);
    await waitFor(() => expect(dial).toHaveAttribute("data-snow-dial", "blizzard"));
    fireEvent.click(dial);
    await waitFor(() => expect(dial).toHaveAttribute("data-snow-dial", "light"));

    // Copy email
    fireEvent.click(screen.getByTitle(DEFAULT_SITE_PROFILE.email));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(DEFAULT_SITE_PROFILE.email));

    // When resumeUrl is present, CV İNDİR appears
    rerender(
      <ConsoleProvider initialEdition="newyear-2027">
        <IdentityPanel
          telemetry={SAMPLE_TELEMETRY}
          profile={{ ...DEFAULT_SITE_PROFILE, resumeUrl: "/uploads/resume.pdf" }}
          projectCount={8}
        />
      </ConsoleProvider>
    );
    const cvLink = screen.getByRole("link", { name: /CV İNDİR/i });
    expect(cvLink).toHaveAttribute("href", "/uploads/resume.pdf");
  });

  it("FeaturedModules renders optional coverImageUrl preview", () => {
    const projects = PORTFOLIO_PROJECTS.map((p, idx) => ({
      ...p,
      id: p.slug,
      published: true,
      sortOrder: idx,
      tagIds: [],
      coverImageUrl: idx === 0 ? "/uploads/projects/cover.png" : undefined,
    }));

    renderWithConsole(<FeaturedModules projects={projects} />);
    expect(screen.getByAltText(projects[0].name)).toBeInTheDocument();
  });

  it("keeps CH.04 ProjectRepoTable strictly decoupled from CH.05 PatchBay clicks", async () => {
    const user = userEvent.setup();
    renderWithConsole(
      <>
        <ProjectRepoTable projects={PORTFOLIO_PROJECTS} pinnedRepos={[]} />
        <PatchBay sockets={STACK_SOCKETS} projects={PORTFOLIO_PROJECTS} />
      </>
    );

    expect(screen.getByText(`${PORTFOLIO_PROJECTS.length} / ${PORTFOLIO_PROJECTS.length} UNITS`)).toBeInTheDocument();

    // Click Docker socket in CH.05 Patch Bay
    const patchBay = document.getElementById("ch-05")!;
    const dockerSocket = within(patchBay).getByRole("button", { name: /Docker/i });
    await user.click(dockerSocket);

    // Patch Bay shows active banner with matched count
    expect(screen.getByText(/AKTİF HAT: Docker/i)).toBeInTheDocument();
    // CH.04 repo table MUST remain untouched (no jump / no cross-filtering)
    expect(screen.getByText(`${PORTFOLIO_PROJECTS.length} / ${PORTFOLIO_PROJECTS.length} UNITS`)).toBeInTheDocument();

    // Filtering inside CH.04 itself still works
    await user.click(screen.getByRole("button", { name: "Home Lab / Sistem" }));
    expect(
      screen.getByText(
        `${PORTFOLIO_PROJECTS.filter((p) => p.category === "ESP32/IoT").length} / ${PORTFOLIO_PROJECTS.length} UNITS`
      )
    ).toBeInTheDocument();
  });

  it("validates and submits CH.06 ServicesContact form", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ ok: true, dispatchId: "MF-TEST1" }), { status: 200 })
    );
    vi.stubGlobal("fetch", fetchMock);

    renderWithConsole(<ServicesContact services={SERVICE_PACKAGES} />);

    // Submit empty -> validation error
    const submitBtn = screen.getByRole("button", { name: "BRİFİNGİ GÖNDER" });
    await user.click(submitBtn);
    expect(await screen.findByRole("alert")).toBeInTheDocument();

    // Fill valid form
    await user.type(screen.getByPlaceholderText(/Örn\. Deniz Yılmaz/i), "İlkay Altınışık");
    await user.type(screen.getByPlaceholderText(/deniz@sirket\.com/i), "ilkay@example.com");
    await user.type(
      screen.getByPlaceholderText(/Ürün hedefi/i),
      "We need a full-stack telemetry dashboard built with Next.js."
    );
    await user.click(submitBtn);

    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith("/api/contact", expect.anything()));
    expect(await screen.findByText(/SİNYAL ALINDI/i)).toBeInTheDocument();
    vi.unstubAllGlobals();
  });

  it("opens QuoteDrawer via custom event and closes via Escape", async () => {
    renderWithConsole(<QuoteDrawer services={SERVICE_PACKAGES} contactEmail="hi@ilkay.dev" />);
    window.dispatchEvent(
      new CustomEvent("matrixfolio:open-quote", { detail: { packageId: "pkg-ai-automation" } })
    );
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText("hi@ilkay.dev")).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("opens CommandConsole with Ctrl+K and lists Admin Control Panel shortcut", async () => {
    renderWithConsole(<CommandConsole projects={PORTFOLIO_PROJECTS} contactEmail="hi@ilkay.dev" />);

    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText(/Admin Kontrol Paneli/i)).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("renders CaseStudyView (with cover image + GitHub Release changelog) and ConsoleFooter", () => {
    const first = {
      ...PORTFOLIO_PROJECTS[0],
      id: PORTFOLIO_PROJECTS[0].slug,
      published: true,
      sortOrder: 1,
      tagIds: [],
      coverImageUrl: "/uploads/projects/arch.png",
      releaseInfo: {
        repoFullName: "ilkay-alti/rss-llm-telegram-bot",
        latestRelease: {
          tagName: "v1.2.0",
          name: "v1.2.0 — Gemini Pipeline",
          publishedAt: "2026-12-27T18:00:00Z",
          htmlUrl: "https://github.com/ilkay-alti/rss-llm-telegram-bot/releases/tag/v1.2.0",
          summary: "Added Telegram inline approval keyboard and SQLite deduplication.",
          isPrerelease: false,
        },
        recentReleases: [
          {
            tagName: "v1.2.0",
            name: "v1.2.0 — Gemini Pipeline",
            publishedAt: "2026-12-27T18:00:00Z",
            htmlUrl: "https://github.com/ilkay-alti/rss-llm-telegram-bot/releases/tag/v1.2.0",
            summary: "Added Telegram inline approval keyboard and SQLite deduplication.",
            isPrerelease: false,
          },
        ],
        lastPushedAt: "2026-12-27T18:00:00Z",
        syncedAt: "2026-12-29T00:00:00Z",
      },
    };

    renderWithConsole(
      <>
        <FeaturedModules projects={[first]} />
        <ProjectRepoTable pinnedRepos={[]} projects={[first]} />
        <CaseStudyView project={first} prevProject={null} nextProject={PORTFOLIO_PROJECTS[1]} />
        <ConsoleFooter telemetry={SAMPLE_TELEMETRY} />
      </>
    );

    expect(screen.getByRole("heading", { level: 1, name: first.name })).toBeInTheDocument();
    expect(screen.getAllByText("v1.2.0").length).toBeGreaterThanOrEqual(3);
    expect(screen.getByText(/05 \/\/ SÜRÜM & CHANGELOG/i)).toBeInTheDocument();
    expect(screen.getByText(/Telegram inline approval keyboard/i)).toBeInTheDocument();
    expect(screen.getAllByText(/27 Ara 2026/i).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("HUB75 371B PAYLOAD")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /llms\.txt/i })).toHaveAttribute("href", "/llms.txt");
  });
});
