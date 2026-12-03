"use client";

import Link from "next/link";

import {
  MobileNavigationDrawer,
  MobileNavigationLink,
  MobileNavigationSection,
} from "@/components/MobileNavigationDrawer";

export default function PublicMobileNavigation({
  guestAccessEnabled,
}: {
  guestAccessEnabled: boolean;
}) {
  return (
    <MobileNavigationDrawer
      id="public-mobile-navigation"
      title="Explore"
      triggerLabel="Open site menu"
      closeLabel="Close site menu"
      breakpoint="md"
      footer={(close) => (
        <>
          {guestAccessEnabled && (
            <p className="mb-4 text-sm leading-6 text-[var(--mundia-muted)]">
              Browse freely as a guest. Sign in to borrow, save, review, or request titles.
            </p>
          )}
          <Link
            href="/sign-in"
            onNavigate={close}
            className="flex min-h-12 items-center justify-center rounded-lg bg-[var(--mundia-navy)] px-4 text-sm font-semibold text-[var(--mundia-paper)] transition-colors hover:bg-[var(--mundia-navy-strong)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--mundia-navy)] focus-visible:ring-offset-2"
          >
            Member sign in
          </Link>
        </>
      )}
    >
      {(close) => (
        <>
          <nav aria-label="Visitor navigation">
            <MobileNavigationSection label="Browse">
              {guestAccessEnabled && (
                <>
                  <MobileNavigationLink
                    href="/guest"
                    label="Books and open learning"
                    description="Browse books and verified open resources"
                    onNavigate={close}
                  />
                  <MobileNavigationLink
                    href="/courses"
                    label="Course reading lists"
                    description="Find reading selected for a course"
                    onNavigate={close}
                  />
                </>
              )}
              <MobileNavigationLink
                href="/features"
                label="What you can do"
                description="See what guests and members can access"
                onNavigate={close}
              />
              <MobileNavigationLink
                href="/about"
                label="About the library"
                description="Meet the contributors and maintainers"
                onNavigate={close}
              />
            </MobileNavigationSection>
          </nav>
        </>
      )}
    </MobileNavigationDrawer>
  );
}
