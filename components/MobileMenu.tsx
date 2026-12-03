"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";

import {
  MobileNavigationDrawer,
  MobileNavigationLink,
  MobileNavigationSection,
} from "@/components/MobileNavigationDrawer";
import { showToast } from "@/lib/toast";

interface MobileMenuProps {
  fullName: string;
  email: string;
  isAdmin: boolean;
}

const MobileMenu = ({ fullName, email, isAdmin }: MobileMenuProps) => {
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleLogout = async () => {
    if (isLoggingOut) return;

    try {
      setIsLoggingOut(true);
      document.cookie = `logout-in-progress=true; path=/; max-age=10; SameSite=Lax${
        window.location.protocol === "https:" ? "; Secure" : ""
      }`;
      await signOut({ redirect: true, callbackUrl: "/sign-in" });
    } catch (error) {
      console.error("Logout error:", error);
      setIsLoggingOut(false);
      showToast.error(
        "Sign out failed",
        "Your session is still active. Please try again.",
      );
    }
  };

  return (
    <MobileNavigationDrawer
      id="mobile-account-menu"
      title="Library menu"
      triggerLabel="Open account menu"
      closeLabel="Close account menu"
      breakpoint="lg"
      footer={() => (
        <div className="space-y-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--mundia-panel)] text-sm font-semibold text-[var(--mundia-navy)]">
              {fullName.charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[var(--mundia-ink)]">
                {fullName}
              </p>
              <p className="truncate text-xs text-[var(--mundia-muted)]">
                {email}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            disabled={isLoggingOut}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-[var(--mundia-line)] text-sm font-medium text-[var(--mundia-ink)] transition-colors hover:bg-[var(--mundia-panel)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--mundia-navy)] disabled:opacity-50"
          >
            {isLoggingOut ? "Signing out…" : "Sign out"}
          </button>
        </div>
      )}
    >
      {(close) => (
        <nav aria-label="Account navigation">
          <MobileNavigationSection label="Explore">
            <MobileNavigationLink
              href="/library"
              label="Library home"
              exact
              onNavigate={close}
            />
            <MobileNavigationLink
              href="/all-books"
              label="Book catalog"
              onNavigate={close}
            />
            <MobileNavigationLink
              href="/resources"
              label="Open learning"
              onNavigate={close}
            />
            <MobileNavigationLink
              href="/courses"
              label="Course reading lists"
              onNavigate={close}
            />
          </MobileNavigationSection>

          <MobileNavigationSection label="Your library">
            <MobileNavigationLink
              href="/my-library"
              label="My library"
              onNavigate={close}
            />
            <MobileNavigationLink
              href="/my-profile"
              label="My account"
              onNavigate={close}
            />
          </MobileNavigationSection>

          {isAdmin && (
            <MobileNavigationSection label="Staff tools">
              <MobileNavigationLink
                href="/admin"
                label="Admin dashboard"
                exact
                onNavigate={close}
              />
              <MobileNavigationLink
                href="/admin/book-requests"
                label="Borrow requests"
                onNavigate={close}
              />
              <MobileNavigationLink
                href="/admin/account-requests"
                label="Account requests"
                onNavigate={close}
              />
            </MobileNavigationSection>
          )}
        </nav>
      )}
    </MobileNavigationDrawer>
  );
};

export default MobileMenu;
