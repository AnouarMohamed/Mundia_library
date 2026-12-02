"use client";

import { useActionState } from "react";
import { requestMissingTitle, type LibraryFeatureActionState } from "@/lib/actions/library-features";

const initialState: LibraryFeatureActionState = { message: "", success: false };

export default function RequestTitleForm() {
  const [state, action, pending] = useActionState(requestMissingTitle, initialState);
  return (
    <form action={action} className="grid gap-4 border border-[var(--mundia-line)] bg-[var(--mundia-surface)] p-5 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <h2 className="font-serif text-2xl text-[var(--mundia-ink)]">Request a missing title</h2>
        <p className="mt-1 text-sm text-[var(--mundia-muted)]">Library staff review requests. You can keep up to five active requests.</p>
      </div>
      <label className="grid gap-1 text-sm font-medium">Title
        <input name="title" required minLength={2} maxLength={255} className="catalog-field min-h-11" />
      </label>
      <label className="grid gap-1 text-sm font-medium">Author (optional)
        <input name="author" maxLength={255} className="catalog-field min-h-11" />
      </label>
      <label className="grid gap-1 text-sm font-medium">ISBN (optional)
        <input name="isbn" inputMode="numeric" maxLength={20} className="catalog-field min-h-11" />
      </label>
      <label className="grid gap-1 text-sm font-medium">Course code (optional)
        <input name="courseCode" maxLength={32} className="catalog-field min-h-11" />
      </label>
      <label className="grid gap-1 text-sm font-medium sm:col-span-2">Why would this title help? (optional)
        <textarea name="reason" maxLength={1000} rows={3} className="catalog-field" />
      </label>
      <button disabled={pending} className="min-h-11 justify-self-start bg-[var(--mundia-navy)] px-5 text-sm font-semibold text-white disabled:opacity-60">
        {pending ? "Sending…" : "Send request"}
      </button>
      {state.message && <p className="self-center text-sm text-[var(--mundia-muted)]" role={state.success ? "status" : "alert"}>{state.message}</p>}
    </form>
  );
}
