"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ShieldAlert } from "lucide-react";

export function AdultGate({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [confirmed, setConfirmed] = useState(false);

  if (confirmed) return <>{children}</>;

  return (
    <div className="container-page flex min-h-[60vh] items-center justify-center py-16">
      <div className="glass w-full max-w-md rounded-2xl p-8 text-center">
        <div className="mx-auto mb-5 grid h-14 w-14 place-items-center rounded-2xl bg-blood-500/15 text-blood-500">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <h1 className="text-xl font-extrabold">Adults only</h1>
        <p className="mt-3 text-[13px] leading-relaxed text-white/50">
          This section contains mature content. By continuing you confirm you are at least 18 years
          old (or the age of majority in your jurisdiction) and consent to viewing adult material.
        </p>
        <div className="mt-6 flex flex-col gap-2">
          <button
            type="button"
            className="btn btn-primary w-full"
            onClick={() => {
              document.cookie = "ab_adult=1; path=/; max-age=2592000; samesite=lax";
              setConfirmed(true);
              router.refresh();
            }}
          >
            I am 18 or older — continue
          </button>
          <button type="button" className="btn btn-ghost w-full" onClick={() => router.push("/")}>
            Take me back
          </button>
        </div>
      </div>
    </div>
  );
}
