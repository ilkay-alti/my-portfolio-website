"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Briefcase,
  FolderKanban,
  Inbox,
  LayoutDashboard,
  LogOut,
  Settings,
  Tags,
} from "lucide-react";
import { toast } from "sonner";

interface AdminShellProps {
  login: string;
  name: string;
  avatarUrl: string;
  newInquiryCount: number;
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { href: "/admin", label: "GENEL BAKIŞ", icon: LayoutDashboard, exact: true },
  { href: "/admin/projects", label: "PROJELER", icon: FolderKanban, exact: false },
  { href: "/admin/tags", label: "TAG & PATCH BAY", icon: Tags, exact: false },
  { href: "/admin/services", label: "HİZMET PAKETLERİ", icon: Briefcase, exact: false },
  { href: "/admin/inquiries", label: "GELEN TALEPLER", icon: Inbox, exact: false },
  { href: "/admin/settings", label: "AYARLAR & YEDEK", icon: Settings, exact: false },
];

export function AdminShell({
  login,
  name,
  newInquiryCount,
  children,
}: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    toast("OTURUM KAPATILDI");
    router.push("/admin/login");
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Admin Mission Control Header Bar */}
      <div className="bento-panel flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <span className="channel-tag flex items-center gap-2">
            <span className="sys-led inline-block" />
            <span style={{ color: "var(--signal)" }}>{"ADMIN // MISSION CONTROL"}</span>
          </span>
          <span
            className="border px-2 py-0.5 font-mono text-[10px]"
            style={{ borderColor: "var(--border)", color: "var(--text-muted)" }}
          >
            @{login} ({name})
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Link href="/" className="mech-btn h-8 px-3">
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>CANLI SİTE</span>
          </Link>
          <button type="button" onClick={handleLogout} className="mech-btn h-8 px-3">
            <LogOut className="h-3.5 w-3.5" />
            <span>ÇIKIŞ</span>
          </button>
        </div>
      </div>

      {/* Horizontal Nav Strip */}
      <nav
        aria-label="Admin navigation"
        className="bento-panel flex flex-wrap items-center gap-1.5 p-2"
      >
        {NAV_ITEMS.map((item) => {
          const active = item.exact
            ? pathname === item.href
            : pathname.startsWith(item.href);
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`mech-btn h-8 px-3 ${active ? "mech-btn-active" : ""}`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
              {item.href === "/admin/inquiries" && newInquiryCount > 0 && (
                <span
                  className="ml-0.5 rounded-[2px] px-1.5 py-0.2 text-[10px] font-bold"
                  style={{
                    backgroundColor: "var(--signal)",
                    color: "var(--signal-contrast)",
                  }}
                >
                  {newInquiryCount}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Active Admin Module View */}
      <div>{children}</div>
    </div>
  );
}
