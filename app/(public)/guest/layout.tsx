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
  return children;
}
