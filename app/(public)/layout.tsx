import Link from "next/link";
import Image from "next/image";
import type { ReactNode } from "react";
import SiteFooter from "@/components/SiteFooter";
import config from "@/lib/config";

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto min-h-screen max-w-[1280px] px-4 sm:px-8 lg:px-12">
      <a
        href="#public-content"
        className="sr-only focus:not-sr-only focus:inline-block focus:py-3"
      >
        Skip to content
      </a>
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--mundia-line)] py-4">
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
            className="h-auto w-36 sm:w-40"
            priority
          />
        </Link>
        <nav
          aria-label="Visitor navigation"
          className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm font-semibold text-[var(--mundia-navy)]"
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
      </header>
      <main id="public-content" className="py-8 sm:py-12">
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}
