import Link from "next/link";

export default function NotFound() {
  return (
    <div className="container-page grid min-h-[60vh] place-items-center py-16">
      <div className="text-center">
        <p className="text-[80px] font-black leading-none text-gold-500/20">404</p>
        <h1 className="mt-2 text-xl font-extrabold">This page slipped through the cracks</h1>
        <p className="mt-2 text-[13px] text-white/45">The title may have been removed or never indexed.</p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link href="/" className="btn btn-primary">
            Back home
          </Link>
          <Link href="/latest" className="btn btn-ghost">
            Browse latest
          </Link>
        </div>
      </div>
    </div>
  );
}
