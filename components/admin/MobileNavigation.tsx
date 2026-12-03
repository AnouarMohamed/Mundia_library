"use client";

import Link from "next/link";
import type { Session } from "next-auth";

import { MobileNavigationDrawer } from "@/components/MobileNavigationDrawer";
import AdminNavLinks from "@/components/admin/AdminNavLinks";
import AdminUserCard from "@/components/admin/AdminUserCard";

const MobileNavigation = ({ session }: { session: Session }) => (
  <MobileNavigationDrawer
    id="admin-mobile-navigation"
    title="Staff menu"
    triggerLabel="Open admin navigation"
    closeLabel="Close admin navigation"
    breakpoint="md"
    footer={(close) => (
      <div className="space-y-3">
        <Link
          href="/library"
          onNavigate={close}
          className="flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-medium text-[var(--mundia-navy)] transition-colors hover:bg-[var(--mundia-panel)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--mundia-navy)]"
        >
          Back to library
        </Link>
        <AdminUserCard session={session} variant="mobile" />
      </div>
    )}
  >
    {(close) => (
      <nav aria-label="Admin navigation">
        <AdminNavLinks onNavigate={close} />
      </nav>
    )}
  </MobileNavigationDrawer>
);

export default MobileNavigation;
