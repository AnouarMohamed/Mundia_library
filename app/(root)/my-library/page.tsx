import Link from "next/link";
import { and, desc, eq, inArray, or } from "drizzle-orm";
import { db } from "@/database/drizzle";
import { books, learningResources, missingTitleRequests, savedTitles } from "@/database/schema";
import RequestTitleForm from "@/components/RequestTitleForm";
import { requireApprovedUser } from "@/lib/security/auth-guards";
import { removeSavedTitle } from "@/lib/actions/library-features";

export const dynamic = "force-dynamic";

export default async function MyLibraryPage() {
  const guard = await requireApprovedUser();
  if (!guard.ok) return null;
  const [saved, requests] = await Promise.all([
    db.select({ savedId: savedTitles.id, createdAt: savedTitles.createdAt, bookId: books.id, bookTitle: books.title, bookAuthor: books.author, resourceId: learningResources.id, resourceTitle: learningResources.title, resourceAuthor: learningResources.author })
      .from(savedTitles)
      .leftJoin(books, eq(savedTitles.bookId, books.id))
      .leftJoin(learningResources, eq(savedTitles.resourceId, learningResources.id))
      .where(and(
        eq(savedTitles.userId, guard.user.id),
        or(eq(books.isActive, true), eq(learningResources.verificationStatus, "VERIFIED")),
      ))
      .orderBy(desc(savedTitles.createdAt)).limit(100),
    db.select().from(missingTitleRequests).where(eq(missingTitleRequests.requesterId, guard.user.id)).orderBy(desc(missingTitleRequests.createdAt)).limit(100),
  ]);
  const alternativeIds = [...new Set(requests.map((item) => item.alternativeBookId).filter((id): id is string => Boolean(id)))];
  const alternatives = alternativeIds.length ? await db.select({ id: books.id, title: books.title }).from(books).where(and(inArray(books.id, alternativeIds), eq(books.isActive, true))) : [];
  const alternativeTitles = new Map(alternatives.map((book) => [book.id, book.title]));

  return (
    <section className="mx-auto max-w-5xl space-y-10">
      <header>
        <p className="text-sm font-medium text-[var(--mundia-gold-strong)]">Your member space</p>
        <h1 className="mt-1 font-serif text-3xl text-[var(--mundia-ink)]">My library</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--mundia-muted)]">Keep a private reading list and follow title requests sent to library staff.</p>
      </header>

      <section>
        <div className="mb-3 flex items-end justify-between gap-4">
          <h2 className="font-serif text-2xl text-[var(--mundia-ink)]">Saved titles</h2>
          <span className="text-sm text-[var(--mundia-muted)]">{saved.length} saved</span>
        </div>
        {saved.length ? <ul className="divide-y divide-[var(--mundia-line)] border-y border-[var(--mundia-line)]">
          {saved.map((item) => {
            const isBook = Boolean(item.bookId);
            const title = item.bookTitle || item.resourceTitle || "Unavailable title";
            const author = item.bookAuthor || item.resourceAuthor;
            const href = item.bookId ? `/books/${item.bookId}` : `/resources/${item.resourceId}`;
            return <li key={item.savedId} className="flex flex-wrap items-center justify-between gap-3 py-4">
              <div><Link href={href} className="font-semibold text-[var(--mundia-navy)] hover:underline">{title}</Link><p className="mt-1 text-sm text-[var(--mundia-muted)]">{isBook ? "Book" : "Open learning"}{author ? ` · ${author}` : ""}</p></div>
              <form action={removeSavedTitle}><input type="hidden" name="id" value={item.savedId} /><button className="min-h-11 border border-[var(--mundia-line)] px-4 text-sm font-semibold">Remove</button></form>
            </li>;
          })}
        </ul> : <p className="border-y border-[var(--mundia-line)] py-6 text-sm text-[var(--mundia-muted)]">Save books and open learning resources from their detail pages to find them here.</p>}
      </section>

      <RequestTitleForm />

      <section>
        <div className="mb-3 flex items-end justify-between gap-4"><h2 className="font-serif text-2xl text-[var(--mundia-ink)]">Title requests</h2><span className="text-sm text-[var(--mundia-muted)]">{requests.length} requests</span></div>
        {requests.length ? <ul className="divide-y divide-[var(--mundia-line)] border-y border-[var(--mundia-line)]">
          {requests.map((request) => <li key={request.id} className="py-4">
            <div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-semibold">{request.title}</h3><p className="mt-1 text-sm text-[var(--mundia-muted)]">{request.author || "Author not listed"}{request.courseCode ? ` · ${request.courseCode}` : ""}</p></div><span className="border border-[var(--mundia-line)] px-2.5 py-1 text-xs font-semibold">{request.status.toLowerCase()}</span></div>
            {request.staffNote && <p className="mt-3 text-sm text-[var(--mundia-muted)]">Staff update: {request.staffNote}</p>}
            {request.alternativeBookId && alternativeTitles.has(request.alternativeBookId) && <Link href={`/books/${request.alternativeBookId}`} className="mt-2 inline-flex min-h-10 items-center text-sm font-semibold text-[var(--mundia-navy)] hover:underline">View suggested alternative: {alternativeTitles.get(request.alternativeBookId)}</Link>}
          </li>)}
        </ul> : <p className="border-y border-[var(--mundia-line)] py-6 text-sm text-[var(--mundia-muted)]">You have not requested a title yet.</p>}
      </section>
    </section>
  );
}
