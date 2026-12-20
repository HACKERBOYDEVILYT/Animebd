"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useSession, signOut } from "next-auth/react";
import { Bookmark, Clapperboard, Flame, Menu, Search, Shield, X } from "lucide-react";
import { SearchBox } from "./SearchBox";

const NAV = [
  { href: "/", label: "Home", icon: Clapperboard },
  { href: "/latest", label: "Latest", icon: Flame },
  { href: "/genres", label: "Genres", icon: Search },
  { href: "/watchlist", label: "Watchlist", icon: Bookmark },
  { href: "/18plus", label: "18+", icon: Shield }
];

export function SiteHeader() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const [open, setOpen] = useState(false);

  const isAdmin = session?.user?.role === "ADMIN" || session?.user?.role === "MODERATOR";

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-white/5 bg-[#07070a]/85 backdrop-blur-xl">
      <div className="container-page flex h-[var(--header-h)] items-center gap-4">
        <Link href="/" className="group flex items-center gap-2" aria-label="AniBox home">
          <span className="relative grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-gold-400 to-gold-600 text-[#17120a] shadow-glow">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>
              <path d="M4 3h5l3 8 3-8h5l-6.5 18h-3L4 3z" />
            </svg>
          </span>
          <span className="text-[19px] font-extrabold tracking-tight">
            Ani<span className="text-gold-400">Box</span>
          </span>
        </Link>

        <nav className="ml-4 hidden items-center gap-1 lg:flex">
          {NAV.map((item) => {
            const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-lg px-3 py-2 text-[13px] font-semibold transition ${
                  active ? "bg-white/10 text-white" : "text-white/60 hover:bg-white/5 hover:text-white"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto hidden w-[290px] md:block">
          <SearchBox />
        </div>

        <div className="ml-auto flex items-center gap-2 md:ml-0">
          {isAdmin ? (
            <Link href="/admin" className="btn btn-ghost !px-3 !py-2 !text-xs">
              <Shield className="h-4 w-4" /> Admin
            </Link>
          ) : null}

          {session?.user ? (
            <div className="hidden items-center gap-2 sm:flex">
              <span className="max-w-[120px] truncate text-xs text-white/60">
                {session.user.name ?? session.user.email}
              </span>
              <button type="button" onClick={() => void signOut({ callbackUrl: "/" })} className="btn btn-ghost !px-3 !py-2 !text-xs">
                Sign out
              </button>
            </div>
          ) : (
            <Link href="/login" className="btn btn-primary hidden !px-4 !py-2 !text-xs sm:inline-flex">
              Sign in
            </Link>
          )}

          <button
            type="button"
            aria-label="Open menu"
            onClick={() => setOpen((value) => !value)}
            className="grid h-9 w-9 place-items-center rounded-lg border border-white/10 bg-white/5 lg:hidden"
          >
            {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {open ? (
        <div className="border-t border-white/5 bg-[#0b0b10] px-4 pb-5 pt-3 lg:hidden">
          <div className="mb-3 md:hidden">
            <SearchBox />
          </div>
          <div className="grid grid-cols-2 gap-2">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-3 py-2.5 text-sm font-medium"
              >
                <item.icon className="h-4 w-4 text-gold-400" />
                {item.label}
              </Link>
            ))}
            <Link href="/login" onClick={() => setOpen(false)} className="col-span-2 btn btn-primary">
              {session?.user ? "Account" : "Sign in"}
            </Link>
          </div>
        </div>
      ) : null}
    </header>
  );
}
