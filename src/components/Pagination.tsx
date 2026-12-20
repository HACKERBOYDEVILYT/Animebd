import Link from "next/link";

export function Pagination({
  page,
  hasMore,
  basePath,
  searchParams
}: {
  page: number;
  hasMore: boolean;
  basePath: string;
  searchParams?: Record<string, string | undefined>;
}) {
  const build = (target: number) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(searchParams ?? {})) {
      if (value) params.set(key, value);
    }
    params.set("page", String(target));
    return `${basePath}?${params.toString()}`;
  };

  if (page <= 1 && !hasMore) return null;

  return (
    <nav className="mt-10 flex items-center justify-center gap-3" aria-label="Pagination">
      {page > 1 ? (
        <Link href={build(page - 1)} className="btn btn-ghost">
          ← Previous
        </Link>
      ) : null}
      <span className="rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-xs font-semibold text-white/60">
        Page {page}
      </span>
      {hasMore ? (
        <Link href={build(page + 1)} className="btn btn-primary">
          Next →
        </Link>
      ) : null}
    </nav>
  );
}
