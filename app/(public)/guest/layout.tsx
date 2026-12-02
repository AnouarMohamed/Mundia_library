import type { Metadata } from "next";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import config from "@/lib/config";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Explore as a guest | Mundiatheque",
  robots: { index: false, follow: false },
  alternates: { canonical: "/guest" },
};

export default function GuestLayout({ children }: { children: ReactNode }) {
  if (!config.env.guestAccessEnabled) notFound();
  return (
    <>
      <div className="mb-8 flex flex-wrap items-baseline gap-x-4 gap-y-1 border-b border-[var(--mundia-line)] pb-4 text-sm">
        <span className="font-semibold text-[var(--mundia-navy)]">
          Guest preview
        </span>
        <p className="text-[var(--mundia-muted)]">
          Explore books, open learning, and course lists. Member sign-in is
          required for account operations.
        </p>
      </div>
      {children}
    </>
  );
}
