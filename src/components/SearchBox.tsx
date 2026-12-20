"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Search, X } from "lucide-react";

export function SearchBox({ autoFocus = false, className = "" }: { autoFocus?: boolean; className?: string }) {
  const router = useRouter();
  const [value, setValue] = useState("");

  // Read the query from the address bar on mount. Using `window` here keeps the
  // component out of the useSearchParams() CSR-bailout path, so it can render
  // inside the root layout without an extra Suspense boundary.
  useEffect(() => {
    const query = new URLSearchParams(window.location.search).get("q");
    if (query) setValue(query);
  }, []);

  return (
    <form
      className={`relative flex items-center ${className}`}
      onSubmit={(event) => {
        event.preventDefault();
        const query = value.trim();
        if (!query) return;
        router.push(`/search?q=${encodeURIComponent(query)}`);
      }}
      role="search"
    >
      <Search className="pointer-events-none absolute left-3 h-4 w-4 text-white/40" aria-hidden />
      <input
        type="search"
        autoFocus={autoFocus}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="Search movies, series, anime…"
        aria-label="Search titles"
        className="field !pl-9 !pr-9 !py-2 !text-[13px] !rounded-full bg-white/5"
      />
      {value ? (
        <button
          type="button"
          onClick={() => setValue("")}
          aria-label="Clear search"
          className="absolute right-3 text-white/40 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      ) : null}
    </form>
  );
}
