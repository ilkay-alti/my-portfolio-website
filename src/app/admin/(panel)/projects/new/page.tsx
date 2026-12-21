import { prisma } from "@/lib/prisma";
import {
  ProjectEditorClient,
  type ProjectEditorInitial,
} from "@/components/admin/ProjectEditorClient";

export const dynamic = "force-dynamic";

function guessCategory(lang: string, topics: string[]): "AI" | "3D" | "ESP32/IoT" | "Web" {
  const hay = `${lang} ${topics.join(" ")}`.toLowerCase();
  if (/esp32|iot|mqtt|arduino|stm32|embedded|c\+\+/.test(hay)) return "ESP32/IoT";
  if (/three|webgl|glsl|shader|3d|r3f/.test(hay)) return "3D";
  if (/ai|llm|rag|agent|ml|openai|gemini|python/.test(hay)) return "AI";
  return "Web";
}

export default async function NewAdminProjectPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const [params, tags, count] = await Promise.all([
    searchParams,
    prisma.techTag.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    prisma.project.count(),
  ]);

  const ghName = params.ghName || "";
  const ghFullName = params.ghFullName || "";
  const ghDesc = params.ghDesc || "";
  const ghUrl = params.ghUrl || "";
  const ghHome = params.ghHome || "";
  const ghStars = Number(params.ghStars || 0) || 0;
  const ghLang = params.ghLang || "";
  const ghTopics = (params.ghTopics || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const ghYear = Number(params.ghYear || new Date().getFullYear());

  // Auto-match existing TechTags from GitHub language & topics
  const matchTokens = new Set(
    [ghLang, ...ghTopics].map((s) => s.toLowerCase()).filter(Boolean)
  );
  const matchedTagIds = tags
    .filter((t) => {
      const lower = t.name.toLowerCase();
      return (
        matchTokens.has(lower) ||
        Array.from(matchTokens).some(
          (tok) => lower.includes(tok) || tok.includes(lower.replace(/\./g, ""))
        )
      );
    })
    .map((t) => t.id);

  const nextSerial = `MOD-${String(count + 1).padStart(2, "0")}`;
  const slug = ghName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  const initial: ProjectEditorInitial = {
    slug,
    serialCode: nextSerial,
    name: ghName,
    featured: false,
    published: true,
    sortOrder: count + 1,
    category: ghName ? guessCategory(ghLang, ghTopics) : "Web",
    status: "PROD",
    year: ghYear,
    impactScore: ghStars,
    stars: ghStars,
    githubRepoFullName: ghFullName,
    repoUrl: ghUrl,
    liveUrl: ghHome,
    coverImageUrl: "",
    summaryTr: ghDesc || "",
    summaryEn: ghDesc || "",
    headlineLabelTr: ghStars > 0 ? "GITHUB YILDIZ" : "DURUM",
    headlineLabelEn: ghStars > 0 ? "GITHUB STARS" : "STATUS",
    headlineValue: ghStars > 0 ? `${ghStars} ★` : "LIVE",
    tagIds: matchedTagIds,
    caseStudy: {
      problem: { tr: ghDesc || "", en: ghDesc || "" },
      constraints: [],
      architecture: [
        { layer: "CORE // SYSTEM", spec: { tr: "", en: "" } },
      ],
      telemetry: ghStars > 0
        ? [{ label: { tr: "GITHUB YILDIZ", en: "GITHUB STARS" }, value: String(ghStars) }]
        : [],
      outcomes: [],
    },
  };

  return (
    <ProjectEditorClient
      initial={initial}
      availableTags={tags.map((t) => ({
        id: t.id,
        name: t.name,
        code: t.code,
        group: t.group,
      }))}
    />
  );
}
