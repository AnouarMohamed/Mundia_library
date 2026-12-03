import Link from "next/link";
import Image from "next/image";
import type { ReactNode } from "react";
import SiteFooter from "@/components/SiteFooter";
import Header from "@/components/Header";
import PublicMobileNavigation from "@/components/PublicMobileNavigation";
import config from "@/lib/config";
import { getApprovedPublicViewer } from "@/lib/security/public-viewer";

export default async function PublicLayout({ children }: { children: ReactNode }) {
  const viewer = await getApprovedPublicViewer();
  return (
    <div className="mx-auto flex min-h-screen max-w-[1280px] flex-col px-4 sm:px-8 lg:px-12">
      <a
        href="#public-content"
        className="sr-only focus:not-sr-only focus:inline-block focus:py-3"
      >
        Skip to content
      </a>
      {viewer ? <Header session={viewer.session} /> : <header className="flex items-center justify-between gap-3 border-b border-[var(--mundia-line)] py-3 sm:py-4">
        <Link
          href={config.env.guestAccessEnabled ? "/guest" : "/sign-in"}
          aria-label="Mundiapolis Library"
          className="inline-flex min-h-11 items-center"
        >
          <Image
            src="/images/mundiapolis-logo-transparent.png"
            alt="Mundiapolis Library"
            width={161}
            height={50}
            className="h-auto w-32 sm:w-40"
            priority
          />
        </Link>
        <nav
          aria-label="Visitor navigation"
          className="hidden flex-wrap items-center gap-x-5 gap-y-1 text-sm font-semibold text-[var(--mundia-navy)] md:flex"
        >
          <Link
            href="/features"
            className="inline-flex min-h-11 items-center hover:underline"
          >
            Features
          </Link>
          {config.env.guestAccessEnabled && (
            <Link
              href="/guest"
              prefetch={false}
              className="inline-flex min-h-11 items-center hover:underline"
            >
              Explore
            </Link>
          )}
          {config.env.guestAccessEnabled && <Link
            href="/courses"
            className="inline-flex min-h-11 items-center hover:underline"
          >
            Course lists
          </Link>}
          <Link
            href="/about"
            className="inline-flex min-h-11 items-center hover:underline"
          >
            About
          </Link>
          <Link
            href="/sign-in"
            className="inline-flex min-h-11 items-center hover:underline"
          >
            Member sign in
          </Link>
        </nav>
        <div className="flex items-center gap-2 md:hidden">
          <Link
            href="/sign-in"
            className="inline-flex min-h-11 items-center px-2 text-sm font-semibold text-[var(--mundia-navy)]"
          >
            Sign in
          </Link>
          <PublicMobileNavigation guestAccessEnabled={config.env.guestAccessEnabled} />
        </div>
      </header>}
      <main id="public-content" className="flex-1 py-6 sm:py-12">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
