import type { Metadata, Viewport } from "next";
import "./globals.css";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { SessionProvider } from "@/components/SessionProvider";

export const metadata: Metadata = {
  title: {
    default: "AniBox — Watch Movies & Series in HD",
    template: "%s · AniBox"
  },
  description:
    "AniBox is a self-hosted streaming front-end: movies, series and anime in HD with season tracking, watchlist and resume playback.",
  applicationName: "AniBox",
  keywords: ["streaming", "movies", "series", "anime", "anibox", "watch online"],
  openGraph: {
    type: "website",
    siteName: "AniBox",
    title: "AniBox — Watch Movies & Series in HD"
  },
  icons: {
    icon: [{ url: "/favicon.svg", type: "image/svg+xml" }]
  }
};

export const viewport: Viewport = {
  themeColor: "#0b0b10",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen antialiased">
        <SessionProvider>
          <SiteHeader />
          <main className="min-h-[70vh] pt-[var(--header-h)]">{children}</main>
          <SiteFooter />
        </SessionProvider>
      </body>
    </html>
  );
}
