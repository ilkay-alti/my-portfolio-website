import React from "react";
import { prisma } from "@/lib/prisma";
import {
  InquiriesClient,
  type AdminInquiryRow,
  type InquiryStatus,
} from "@/components/admin/InquiriesClient";

export const dynamic = "force-dynamic";

export default async function AdminInquiriesPage() {
  const rows = await prisma.quoteInquiry.findMany({
    orderBy: { createdAt: "desc" },
  });

  const initialInquiries: AdminInquiryRow[] = rows.map((r) => ({
    id: r.id,
    dispatchId: r.dispatchId,
    name: r.name,
    email: r.email,
    packageId: r.packageId,
    budget: r.budget,
    message: r.message,
    locale: r.locale,
    status: r.status as InquiryStatus,
    adminNote: r.adminNote,
    createdAt: r.createdAt.toISOString(),
  }));

  return <InquiriesClient initialInquiries={initialInquiries} />;
}
