import Link from "next/link";
import { notFound } from "next/navigation";
import BookCover from "@/components/BookCover";
import { getGuestBook } from "@/lib/guest/catalog";
import { guestCover } from "@/lib/guest/params";
import CitationActions from "@/components/CitationActions";
import SaveTitleForm from "@/components/SaveTitleForm";
import { requireApprovedUser } from "@/lib/security/auth-guards";

export default async function GuestBookPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const book = await getGuestBook((await params).id);
  if (!book) notFound();
  const guard = await requireApprovedUser();
  const details = [
    ["Published", book.publicationYear],
    ["Publisher", book.publisher],
    ["Language", book.language],
    ["Pages", book.pageCount],
    ["ISBN", book.isbn],
    ["Member rating", book.rating ? `${book.rating} / 5` : null],
  ];
  return (
    <article className="mx-auto max-w-4xl">
      <Link
        href="/guest"
        prefetch={false}
        className="inline-flex min-h-11 items-center text-sm font-semibold text-[var(--mundia-navy)] hover:underline"
      >
        Back to library books
      </Link>
      <header className="mt-5 flex items-start gap-5 border-b border-[var(--mundia-line)] pb-7 sm:gap-8">
        <BookCover
          title={book.title}
          coverColor="#203958"
          coverImage={guestCover(book.coverUrl)}
          variant="medium"
          className="hidden shrink-0 sm:block"
        />
        <div className="min-w-0">
          <p className="text-sm text-[var(--mundia-muted)]">{book.category}</p>
          <h1 className="mt-2 break-words font-serif text-3xl sm:text-4xl">
            {book.title}
          </h1>
          <p className="mt-3 text-[var(--mundia-muted)]">By {book.author}</p>
          <p className="mt-5 font-semibold text-[var(--mundia-navy)]">
            {book.available ? "Available to members" : "Currently unavailable"}
          </p>
          {guard.ok ? (
            <Link href={`/books/${book.id}`} className="catalog-action mt-4 inline-flex min-h-12 items-center px-5">
              Continue to borrowing options
            </Link>
          ) : (
            <Link
              href={`/sign-in?callbackUrl=${encodeURIComponent(`/guest/books/${book.id}`)}`}
              className="catalog-action mt-4 inline-flex min-h-12 items-center px-5"
            >
              Sign in to request a borrow
            </Link>
          )}
        </div>
      </header>
      <section className="py-7">
        <h2 className="font-serif text-2xl">About this book</h2>
        <p className="mt-3 max-w-[70ch] whitespace-pre-line text-sm leading-7 text-[var(--mundia-muted)]">
          {book.description}
        </p>
        {book.summary && (
          <p className="mt-4 max-w-[70ch] whitespace-pre-line text-sm leading-7 text-[var(--mundia-muted)]">
            {book.summary}
          </p>
        )}
      </section>
      <dl className="grid gap-x-8 sm:grid-cols-2">
        {details.map(([label, value]) => (
          <div
            key={label}
            className="flex justify-between gap-5 border-t border-[var(--mundia-line)] py-3 text-sm"
          >
            <dt className="text-[var(--mundia-muted)]">{label}</dt>
            <dd className="break-words text-right">{value || "Not listed"}</dd>
          </div>
        ))}
      </dl>
      <CitationActions record={{ title: book.title, author: book.author, year: book.publicationYear, publisher: book.publisher, isbn: book.isbn ?? undefined }} />
      {guard.ok ? <SaveTitleForm id={book.id} kind="book" /> : (
        <Link href={`/sign-in?callbackUrl=${encodeURIComponent(`/guest/books/${book.id}`)}`} className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-[var(--mundia-navy)] hover:underline">Sign in to save this title</Link>
      )}
    </article>
  );
}
