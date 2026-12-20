import { Hero } from "@/components/Hero";
import { SectionRow } from "@/components/SectionRow";
import { PosterGrid } from "@/components/PosterGrid";
import { getHome, getLatest } from "@/lib/catalog";
import Link from "next/link";
import { Flame } from "lucide-react";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function HomePage() {
  let content: Awaited<ReturnType<typeof getHome>> | null = null;
  let latest: Awaited<ReturnType<typeof getLatest>> | null = null;
  let failure: string | null = null;

  try {
    [content, latest] = await Promise.all([getHome(), getLatest(1, 14)]);
  } catch (err) {
    failure = (err as Error).message;
  }

  if (failure && !content) {
    return (
      <div className="container-page py-24">
        <div className="mx-auto max-w-lg rounded-2xl border border-white/10 bg-white/[0.03] p-8 text-center">
          <h1 className="text-lg font-bold">Catalogue is warming up</h1>
          <p className="mt-2 text-[13px] leading-relaxed text-white/50">
            The upstream source did not answer in time. The background worker keeps retrying every
            mirror — refresh in a moment.
          </p>
          <Link href="/latest" className="btn btn-primary mt-6">
            Try Latest
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container-page py-6">
      {content?.hero?.length ? <Hero items={content.hero} /> : null}

      {latest?.items?.length ? (
        <SectionRow
          title="Recently added"
          subtitle="Fresh from the source, indexed minutes ago"
          items={latest.items}
          href="/latest"
        />
      ) : null}

      {content?.sections?.map((section) => (
        <SectionRow
          key={section.key}
          title={section.title}
          items={section.items}
          href={`/search?q=${encodeURIComponent(section.title)}`}
        />
      ))}

      <section className="mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Feature
          icon={<Flame className="h-5 w-5" />}
          title="Auto-indexed"
          body="A background worker crawls new releases, fills in posters, tags, seasons and subtitles — no manual steps."
        />
        <Feature
          icon={<span className="text-sm font-black">4K</span>}
          title="Range-aware proxy"
          body="MP4 is streamed with HTTP Range so seeking is instant; HLS manifests are rewritten to stay on your domain."
        />
        <Feature
          icon={<span className="text-sm font-black">∞</span>}
          title="Mirror failover"
          body="Every source is health-checked. A dead mirror is skipped automatically and the next one takes over."
        />
      </section>

      {content?.sections?.length === 0 && latest?.items?.length ? (
        <div className="mt-10">
          <PosterGrid items={latest.items} />
        </div>
      ) : null}
    </div>
  );
}

function Feature({ icon, title, body }: { icon: React.ReactNode; title: string; body: string }) {
  return (
    <div className="rounded-2xl border border-white/8 bg-white/[0.025] p-6 transition hover:border-gold-500/30">
      <div className="mb-4 grid h-10 w-10 place-items-center rounded-xl bg-gold-500/10 text-gold-400">
        {icon}
      </div>
      <h3 className="text-sm font-bold">{title}</h3>
      <p className="mt-2 text-[12px] leading-relaxed text-white/45">{body}</p>
    </div>
  );
}
