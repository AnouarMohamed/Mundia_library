import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import config from "@/lib/config";

export default function CourseListPublicLayout({ children }: { children: ReactNode }) {
  if (!config.env.guestAccessEnabled) notFound();
  return children;
}
