import Link from "next/link";
import { asc, eq } from "drizzle-orm";
import { db } from "@/database/drizzle";
import { courseReadingLists } from "@/database/schema";
import { getApprovedPublicViewer } from "@/lib/security/public-viewer";

export const dynamic = "force-dynamic";

export default async function CourseReadingListsPage() {
  const [lists, viewer] = await Promise.all([
    db
      .select()
      .from(courseReadingLists)
      .where(eq(courseReadingLists.status, "PUBLISHED"))
      .orderBy(
        asc(courseReadingLists.courseCode),
        asc(courseReadingLists.term),
        asc(courseReadingLists.title),
      )
      .limit(200),
    getApprovedPublicViewer(),
  ]);

  return (
    <section className="mx-auto max-w-5xl">
      <header className="mb-8 border-b border-[var(--mundia-line)] pb-6">
        <p className="text-sm font-medium text-[var(--mundia-gold-strong)]">
          Open to everyone
        </p>
        <h1 className="mt-1 font-serif text-3xl text-[var(--mundia-ink)]">
          Course reading lists
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--mundia-muted)]">
          {viewer
            ? "Browse readings published by library staff. Your member account stays signed in, so you can open books and resources with member options."
            : "Browse reading recommendations published by library staff. You can open books and verified open learning resources without signing in."}
        </p>
      </header>
      {lists.length ? (
        <ul className="grid gap-4 md:grid-cols-2">
          {lists.map((list) => (
            <li
              key={list.id}
              className="border border-[var(--mundia-line)] bg-[var(--mundia-surface)] p-5"
            >
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--mundia-gold-strong)]">
                {list.courseCode} · {list.term}
              </p>
              <h2 className="mt-2 font-serif text-2xl text-[var(--mundia-ink)]">
                {list.title}
              </h2>
              <p className="mt-1 font-medium">{list.courseName}</p>
              {list.description && (
                <p className="mt-3 text-sm leading-6 text-[var(--mundia-muted)]">
                  {list.description}
                </p>
              )}
              <Link
                href={`/courses/${list.id}`}
                className="mt-4 inline-flex min-h-11 items-center font-semibold text-[var(--mundia-navy)] hover:underline"
              >
                View readings
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="border-y border-[var(--mundia-line)] py-8 text-sm text-[var(--mundia-muted)]">
          No course lists are published yet.
        </p>
      )}
    </section>
  );
}
