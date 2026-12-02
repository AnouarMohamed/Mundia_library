import Link from "next/link";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/database/drizzle";
import { books, courseReadingLists, learningResources } from "@/database/schema";
import CourseReadingListForm from "@/components/admin/CourseReadingListForm";
import { publishCourseReadingList } from "@/lib/actions/library-features";

export const dynamic = "force-dynamic";

export default async function AdminCourseReadingListsPage() {
  const [lists, activeBooks, resources] = await Promise.all([
    db.select().from(courseReadingLists).orderBy(desc(courseReadingLists.updatedAt)).limit(100),
    db.select({ id: books.id, title: books.title, author: books.author }).from(books).where(eq(books.isActive, true)).orderBy(asc(books.title)).limit(300),
    db.select({ id: learningResources.id, title: learningResources.title, author: learningResources.author, label: learningResources.category }).from(learningResources).where(eq(learningResources.verificationStatus, "VERIFIED")).orderBy(asc(learningResources.title)).limit(300),
  ]);
  return <section className="admin-content space-y-8">
    <header className="border-b border-[var(--mundia-line)] pb-6"><p className="text-sm text-[var(--mundia-muted)]">Teaching and learning</p><h1 className="mt-1 font-serif text-3xl">Course reading lists</h1><p className="mt-2 max-w-3xl text-sm leading-6 text-[var(--mundia-muted)]">Build lists from active books and verified open resources. Only published lists are visible to visitors.</p></header>
    <CourseReadingListForm books={activeBooks} resources={resources} />
    <section><h2 className="mb-3 font-serif text-2xl">Existing lists</h2>{lists.length ? <ul className="divide-y divide-[var(--mundia-line)] border-y border-[var(--mundia-line)]">{lists.map((list) => <li key={list.id} className="flex flex-wrap items-center justify-between gap-4 py-4"><div><p className="text-xs font-semibold uppercase text-[var(--mundia-gold-strong)]">{list.courseCode} · {list.term} · {list.status.toLowerCase()}</p><h3 className="mt-1 font-semibold">{list.title}</h3><p className="text-sm text-[var(--mundia-muted)]">{list.courseName}</p></div><div className="flex gap-2">{list.status === "PUBLISHED" && <Link href={`/courses/${list.id}`} className="inline-flex min-h-11 items-center px-3 text-sm font-semibold text-[var(--mundia-navy)] hover:underline">View</Link>}{list.status !== "ARCHIVED" && <form action={publishCourseReadingList}><input type="hidden" name="id" value={list.id} /><input type="hidden" name="action" value={list.status === "PUBLISHED" ? "ARCHIVE" : "PUBLISH"} /><button className="min-h-11 border border-[var(--mundia-line)] px-4 text-sm font-semibold">{list.status === "PUBLISHED" ? "Archive" : "Publish"}</button></form>}</div></li>)}</ul> : <p className="border-y border-[var(--mundia-line)] py-6 text-sm">No lists created yet.</p>}</section>
  </section>;
}
