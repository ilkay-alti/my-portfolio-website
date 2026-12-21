import { loadTelemetryServer } from "@/lib/telemetry";
import {
  getPatchBayTags,
  getPublishedProjects,
  getPublishedServices,
  getSiteProfile,
} from "@/lib/portfolio-data";
import { buildHomeJsonLd, serializeJsonLd } from "@/lib/seo";
import { IdentityPanel } from "@/components/sections/IdentityPanel";
import { LedMatrixSection } from "@/components/led/LedMatrixSection";
import { FeaturedModules } from "@/components/sections/FeaturedModules";
import { ProjectRepoTable } from "@/components/sections/ProjectRepoTable";
import { PatchBay } from "@/components/sections/PatchBay";
import { ServicesContact } from "@/components/sections/ServicesContact";
import { ConsoleFooter } from "@/components/layout/ConsoleFooter";
import { RevealSection } from "@/components/motion/RevealSection";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [profile, projects, patchBayTags, services] = await Promise.all([
    getSiteProfile(),
    getPublishedProjects(),
    getPatchBayTags(),
    getPublishedServices(),
  ]);
  const telemetry = loadTelemetryServer();
  const homeJsonLd = buildHomeJsonLd(profile, projects, patchBayTags);

  return (
    <div className="flex flex-col gap-4">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(homeJsonLd) }}
      />
      <RevealSection immediate delayMs={30}>
        <IdentityPanel
          telemetry={telemetry}
          profile={profile}
          projectCount={projects.length}
        />
      </RevealSection>

      <RevealSection immediate delayMs={130}>
        <LedMatrixSection telemetry={telemetry} />
      </RevealSection>

      <RevealSection>
        <FeaturedModules projects={projects} />
      </RevealSection>

      <RevealSection>
        <ProjectRepoTable
          projects={projects}
          pinnedRepos={telemetry.pinnedRepos}
        />
      </RevealSection>

      <RevealSection>
        <PatchBay sockets={patchBayTags} projects={projects} />
      </RevealSection>

      <RevealSection>
        <ServicesContact services={services} />
      </RevealSection>

      <RevealSection>
        <ConsoleFooter telemetry={telemetry} />
      </RevealSection>
    </div>
  );
}
