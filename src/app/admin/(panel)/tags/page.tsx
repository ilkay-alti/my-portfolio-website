import { prisma } from "@/lib/prisma";
import { TagManagerClient, type AdminTagRow } from "@/components/admin/TagManagerClient";

export const dynamic = "force-dynamic";

export default async function AdminTagsPage() {
  const rows = await prisma.techTag.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: {
      projects: {
        include: {
          project: { select: { id: true, serialCode: true, name: true } },
        },
      },
    },
  });

  const tags: AdminTagRow[] = rows.map((t) => ({
    id: t.id,
    name: t.name,
    code: t.code,
    group: t.group as AdminTagRow["group"],
    spec: t.spec,
    showInPatchBay: t.showInPatchBay,
    sortOrder: t.sortOrder,
    linkedProjects: t.projects.map((pt) => pt.project),
  }));

  return <TagManagerClient initialTags={tags} />;
}
