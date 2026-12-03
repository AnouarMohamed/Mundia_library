import { cache } from "react";
import { requireUser } from "@/lib/security/auth-guards";

/** Resolve the current public-page viewer once per server render. */
export const getApprovedPublicViewer = cache(async () => {
  const guard = await requireUser();
  return guard.ok && guard.user.status === "APPROVED" ? guard : null;
});
