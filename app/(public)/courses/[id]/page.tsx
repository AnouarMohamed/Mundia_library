import Link from "next/link";
import { and, asc, eq, or } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/database/drizzle";
import {
  books,
  courseReadingListItems,
  courseReadingLists,
  learningResources,
} from "@/database/schema";
import { getApprovedPublicViewer } from "@/lib/security/public-viewer";

export const dynamic = "force-dynamic";

export default async function CourseReadingListPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const id = (await params).id;
  const [list, viewer] = await Promise.all([
    db
      .select()
      .from(courseReadingLists)
      .where(
        and(
          eq(courseReadingLists.id, id),
          eq(courseReadingLists.status, "PUBLISHED"),
        ),
      )
      .limit(1),
    getApprovedPublicViewer(),
  ]);
  if (!list[0]) notFound();

  const items = await db
    .select({
      designation: courseReadingListItems.designation,
      note: courseReadingListItems.note,
      bookId: books.id,
      bookTitle: books.title,
      bookAuthor: books.author,
      availableCopies: books.availableCopies,
      resourceId: learningResources.id,
      resourceTitle: learningResources.title,
      resourceAuthor: learningResources.author,
      resourceCategory: learningResources.category,
      resourceSource: learningResources.sourceName,
    })
    .from(courseReadingListItems)
    .leftJoin(books, eq(courseReadingListItems.bookId, books.id))
    .leftJoin(
      learningResources,
      eq(courseReadingListItems.resourceId, learningResources.id),
    )
    .where(
      and(
        eq(courseReadingListItems.listId, id),
        or(
          eq(books.isActive, true),
          eq(learningResources.verificationStatus, "VERIFIED"),
        ),
      ),
    )
    .orderBy(asc(courseReadingListItems.displayOrder));

  return (
    <article className="mx-auto max-w-4xl">
      <Link
        href="/courses"
        className="inline-flex min-h-11 items-center text-sm font-semibold text-[var(--mundia-navy)] hover:underline"
      >
        All course lists
      </Link>
      <header className="mt-4 border-b border-[var(--mundia-line)] pb-6">
        <p className="text-sm font-semibold text-[var(--mundia-gold-strong)]">
          {list[0].courseCode} · {list[0].term}
        </p>
        <h1 className="mt-2 font-serif text-3xl text-[var(--mundia-ink)]">
          {list[0].title}
        </h1>
        <p className="mt-2 font-medium">{list[0].courseName}</p>
        {list[0].description && (
          <p className="mt-3 max-w-[70ch] text-sm leading-6 text-[var(--mundia-muted)]">
            {list[0].description}
          </p>
        )}
      </header>
      <ol className="divide-y divide-[var(--mundia-line)]">
        {items.map((item, index) => {
          const title = item.bookTitle || item.resourceTitle || "Reading";
          const isBook = Boolean(item.bookId);
          const href = item.bookId
            ? `${viewer ? "/books" : "/guest/books"}/${item.bookId}`
            : `${viewer ? "/resources" : "/guest/resources"}/${item.resourceId}`;
          return (
            <li
              key={`${item.bookId || item.resourceId}-${index}`}
              className="flex flex-wrap items-start justify-between gap-3 py-5"
            >
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wide text-[var(--mundia-gold-strong)]">
                  {item.designation.toLowerCase()}
                </p>
                <h2 className="mt-1 font-serif text-xl">
                  <Link
                    href={href}
                    className="hover:text-[var(--mundia-navy)] hover:underline"
                  >
                    {title}
                  </Link>
                </h2>
                <p className="mt-1 text-sm text-[var(--mundia-muted)]">
                  {item.bookAuthor ||
                    item.resourceAuthor ||
                    "Author not listed"}
                  {item.resourceCategory ? ` · ${item.resourceCategory}` : ""}
                </p>
                {item.note && (
                  <p className="mt-2 text-sm text-[var(--mundia-muted)]">
                    {item.note}
                  </p>
                )}
              </div>
              <span className="min-w-0 max-w-full break-words text-sm text-[var(--mundia-muted)]">
                {isBook
                  ? Number(item.availableCopies || 0) > 0
                    ? "Copies available"
                    : "No copies currently available"
                  : `Open resource${item.resourceSource ? ` · ${item.resourceSource}` : ""}`}
              </span>
            </li>
          );
        })}
      </ol>
      <p className="mt-6 border-t border-[var(--mundia-line)] pt-5 text-sm leading-6 text-[var(--mundia-muted)]">
        {viewer
          ? "You are signed in. Open a reading to use its member borrowing, saving, and reporting options."
          : "Visitors can browse course lists and open resources. Borrowing, reservations, and saved titles require an approved member account."}
      </p>
    </article>
  );
}
