"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  BarChart3,
  Clapperboard,
  Download,
  FileText,
  Flag,
  LayoutDashboard,
  Megaphone,
  MessageSquare,
  Settings,
  Users
} from "lucide-react";

const LINKS = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/sources", label: "Sources", icon: Activity },
  { href: "/admin/imports", label: "Import queue", icon: Download },
  { href: "/admin/review", label: "Review queue", icon: Flag },
  { href: "/admin/titles", label: "Titles", icon: Clapperboard },
  { href: "/admin/users", label: "Users", icon: Users },
  { href: "/admin/comments", label: "Comments", icon: MessageSquare },
  { href: "/admin/ads", label: "Ads", icon: Megaphone },
  { href: "/admin/settings", label: "Settings", icon: Settings },
  { href: "/admin/logs", label: "Audit log", icon: FileText }
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="container-page grid gap-6 py-6 lg:grid-cols-[220px_minmax(0,1fr)]">
      <aside className="lg:sticky lg:top-[calc(var(--header-h)+16px)] lg:self-start">
        <div className="mb-3 flex items-center gap-2 px-2">
          <BarChart3 className="h-4 w-4 text-gold-400" />
          <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-white/40">
            Control panel
          </span>
        </div>
        <nav className="flex flex-wrap gap-1.5 lg:flex-col">
          {LINKS.map((link) => {
            const active = link.href === "/admin" ? pathname === "/admin" : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-[12.5px] font-semibold transition ${
                  active
                    ? "bg-gold-500/15 text-gold-400"
                    : "text-white/55 hover:bg-white/5 hover:text-white"
                }`}
              >
                <link.icon className="h-4 w-4" />
                {link.label}
              </Link>
            );
          })}
        </nav>
      </aside>

      <section className="min-w-0">{children}</section>
    </div>
  );
}
