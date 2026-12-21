import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AdminShell } from "@/components/admin/AdminShell";

export const dynamic = "force-dynamic";

export default async function AdminPanelLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getAdminSession();
  if (!session) {
    redirect("/admin/login");
  }

  const newInquiryCount = await prisma.quoteInquiry.count({
    where: { status: "NEW" },
  });

  return (
    <AdminShell
      login={session.login}
      name={session.name}
      avatarUrl={session.avatarUrl}
      newInquiryCount={newInquiryCount}
    >
      {children}
    </AdminShell>
  );
}
