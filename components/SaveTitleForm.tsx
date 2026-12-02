"use client";

import { useActionState } from "react";
import { toggleSavedTitle, type LibraryFeatureActionState } from "@/lib/actions/library-features";

const initialState: LibraryFeatureActionState = { message: "", success: false };

export default function SaveTitleForm({ id, kind }: { id: string; kind: "book" | "resource" }) {
  const [state, action, pending] = useActionState(toggleSavedTitle, initialState);
  return (
    <form action={action} className="mt-3">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="kind" value={kind} />
      <button type="submit" disabled={pending} className="catalog-page-link min-h-11 px-4">
        {pending ? "Saving…" : "Save to my library"}
      </button>
      {state.message && <p className="mt-2 text-sm text-[var(--mundia-muted)]" aria-live="polite">{state.message}</p>}
    </form>
  );
}
