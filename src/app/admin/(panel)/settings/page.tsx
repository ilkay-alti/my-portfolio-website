import React from "react";
import { prisma } from "@/lib/prisma";
import { getSiteProfile } from "@/lib/portfolio-data";
import { SettingsBackupClient } from "@/components/admin/SettingsBackupClient";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  const [profile, projects, tags, services, inquiries] = await Promise.all([
    getSiteProfile(),
    prisma.project.count(),
    prisma.techTag.count(),
    prisma.servicePackage.count(),
    prisma.quoteInquiry.count(),
  ]);

  return (
    <SettingsBackupClient
      initialProfile={profile}
      dbCounts={{ projects, tags, services, inquiries }}
    />
  );
}
