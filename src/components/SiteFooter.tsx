import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-white/5 bg-[#07070a]">
      <div className="container-page grid gap-10 py-12 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-gold-400 to-gold-600 text-[#17120a]">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden>
                <path d="M4 3h5l3 8 3-8h5l-6.5 18h-3L4 3z" />
              </svg>
            </span>
            <span className="text-base font-extrabold">
              Ani<span className="text-gold-400">Box</span>
            </span>
          </div>
          <p className="mt-4 max-w-sm text-[13px] leading-relaxed text-white/45">
            AniBox indexes publicly available metadata and streams media through your own server.
            Nothing is hosted here — all playback is proxied from the original CDN with a signed link.
          </p>
        </div>

        <FooterColumn title="Browse" links={[["Home", "/"], ["Latest", "/latest"], ["Genres", "/genres"], ["18+", "/18plus"]]} />
        <FooterColumn title="Account" links={[["Watchlist", "/watchlist"], ["Sign in", "/login"], ["Search", "/search"]]} />

        <div>
          <h3 className="mb-4 text-[11px] font-bold uppercase tracking-[0.14em] text-white/40">Notice</h3>
          <p className="text-[12px] leading-relaxed text-white/35">
            This instance is self-hosted. The operator is responsible for the content it indexes
            and for complying with local law. DMCA: dmca@anibox.local
          </p>
        </div>
      </div>

      <div className="border-t border-white/5">
        <div className="container-page flex flex-col items-center justify-between gap-2 py-5 text-[11px] text-white/30 sm:flex-row">
          <span>© {new Date().getFullYear()} AniBox. All rights reserved.</span>
          <span>Built with Next.js · Prisma · Redis · Meilisearch</span>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <div>
      <h3 className="mb-4 text-[11px] font-bold uppercase tracking-[0.14em] text-white/40">{title}</h3>
      <ul className="space-y-2.5">
        {links.map(([label, href]) => (
          <li key={href}>
            <Link href={href} className="text-[13px] text-white/55 transition hover:text-gold-400">
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
