"use client";

import { useActionState } from "react";
import { createCourseReadingList, type LibraryFeatureActionState } from "@/lib/actions/library-features";

const initialState: LibraryFeatureActionState = { message: "", success: false };

type Choice = { id: string; title: string; author: string | null; label?: string | null };

export default function CourseReadingListForm({ books, resources }: { books: Choice[]; resources: Choice[] }) {
  const [state, action, pending] = useActionState(createCourseReadingList, initialState);
  return <form action={action} className="grid gap-4 border border-[var(--mundia-line)] bg-[var(--mundia-surface)] p-5 md:grid-cols-2">
    <div className="md:col-span-2"><h2 className="font-serif text-2xl">Create a draft</h2><p className="mt-1 text-sm text-[var(--mundia-muted)]">Drafts stay private until a staff member publishes them.</p></div>
    <label className="grid gap-1 text-sm font-medium">Course code<input name="courseCode" required minLength={2} maxLength={32} className="catalog-field min-h-11" /></label>
    <label className="grid gap-1 text-sm font-medium">Course name<input name="courseName" required minLength={2} maxLength={160} className="catalog-field min-h-11" /></label>
    <label className="grid gap-1 text-sm font-medium">Term<input name="term" required minLength={2} maxLength={80} placeholder="Fall 2026" className="catalog-field min-h-11" /></label>
    <label className="grid gap-1 text-sm font-medium">Reading list title<input name="title" required minLength={2} maxLength={255} className="catalog-field min-h-11" /></label>
    <label className="grid gap-1 text-sm font-medium md:col-span-2">Description<textarea name="description" maxLength={1500} rows={3} className="catalog-field" /></label>
    <fieldset className="max-h-72 overflow-auto border border-[var(--mundia-line)] p-3"><legend className="px-1 text-sm font-semibold">Required books</legend>{books.length ? books.map((book) => <label key={book.id} className="flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" name="bookIds" value={book.id} className="size-4 accent-[var(--mundia-navy)]" /><span>{book.title}<span className="text-[var(--mundia-muted)]">{book.author ? ` · ${book.author}` : ""}</span></span></label>) : <p className="text-sm text-[var(--mundia-muted)]">No active books.</p>}</fieldset>
    <fieldset className="max-h-72 overflow-auto border border-[var(--mundia-line)] p-3"><legend className="px-1 text-sm font-semibold">Recommended open resources</legend>{resources.length ? resources.map((resource) => <label key={resource.id} className="flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" name="resourceIds" value={resource.id} className="size-4 accent-[var(--mundia-navy)]" /><span>{resource.title}<span className="text-[var(--mundia-muted)]">{resource.author ? ` · ${resource.author}` : resource.label ? ` · ${resource.label}` : ""}</span></span></label>) : <p className="text-sm text-[var(--mundia-muted)]">No verified open resources.</p>}</fieldset>
    <button disabled={pending} className="min-h-11 justify-self-start bg-[var(--mundia-navy)] px-5 text-sm font-semibold text-white disabled:opacity-60">{pending ? "Saving…" : "Save draft"}</button>
    {state.message && <p className="self-center text-sm text-[var(--mundia-muted)]" role={state.success ? "status" : "alert"}>{state.message}</p>}
  </form>;
}
