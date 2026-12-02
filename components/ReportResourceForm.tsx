"use client";

import { useActionState } from "react";
import { reportResourceLink, type LibraryFeatureActionState } from "@/lib/actions/library-features";

const initialState: LibraryFeatureActionState = { message: "", success: false };

export default function ReportResourceForm({ resourceId }: { resourceId: string }) {
  const [state, action, pending] = useActionState(reportResourceLink, initialState);
  return (
    <details className="mt-8 border-t border-[var(--mundia-line)] pt-5">
      <summary className="min-h-11 cursor-pointer text-sm font-semibold text-[var(--mundia-navy)]">Report a problem with this resource</summary>
      <form action={action} className="mt-4 grid max-w-xl gap-3">
        <input type="hidden" name="resourceId" value={resourceId} />
        <label className="grid gap-1 text-sm">What is wrong?
          <select name="reason" required className="catalog-field min-h-11">
            <option value="BROKEN">The link does not work</option>
            <option value="WRONG_ITEM">The link opens a different resource</option>
            <option value="OTHER">Something else</option>
          </select>
        </label>
        <label className="grid gap-1 text-sm">Details (optional)
          <textarea name="details" maxLength={500} rows={3} className="catalog-field" />
        </label>
        <button disabled={pending} className="catalog-page-link min-h-11 justify-self-start px-4">{pending ? "Sending…" : "Send report"}</button>
        {state.message && <p className="text-sm text-[var(--mundia-muted)]" role={state.success ? "status" : "alert"}>{state.message}</p>}
      </form>
    </details>
  );
}
