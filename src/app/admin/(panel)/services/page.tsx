import { prisma } from "@/lib/prisma";
import {
  ServicesManagerClient,
  type AdminServiceRow,
} from "@/components/admin/ServicesManagerClient";

export const dynamic = "force-dynamic";

export default async function AdminServicesPage() {
  const rows = await prisma.servicePackage.findMany({
    orderBy: [{ sortOrder: "asc" }, { code: "asc" }],
  });

  const services: AdminServiceRow[] = rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    code: r.code,
    nameTr: r.nameTr,
    nameEn: r.nameEn,
    taglineTr: r.taglineTr,
    taglineEn: r.taglineEn,
    priceGuideTr: r.priceGuideTr,
    priceGuideEn: r.priceGuideEn,
    turnaroundTr: r.turnaroundTr,
    turnaroundEn: r.turnaroundEn,
    highlighted: r.highlighted,
    published: r.published,
    sortOrder: r.sortOrder,
    deliverables: JSON.parse(r.deliverablesJson),
  }));

  return <ServicesManagerClient initialServices={services} />;
}
