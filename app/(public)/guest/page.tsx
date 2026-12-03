import Link from "next/link";
import BookCover from "@/components/BookCover";
import { LearningResourceCover } from "@/components/LearningResourceCover";
import { listGuestCatalog } from "@/lib/guest/catalog";
import {
  guestCover,
  guestCursorHref,
  guestPageHref,
  GUEST_MAX_PAGE,
  parseGuestParams,
} from "@/lib/guest/params";
import { formatLearningResourceText as displayText } from "@/lib/learning-resources/display-text";
import { getApprovedPublicViewer } from "@/lib/security/public-viewer";

export const runtime = "nodejs";

export default async function GuestPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = parseGuestParams(await searchParams);
  const [result, viewer] = await Promise.all([
    listGuestCatalog(params),
    getApprovedPublicViewer(),
  ]);
  const isResources = params.kind === "resources";
  const isAll = params.kind === "all";
  return (
    <div>
      <header className="max-w-2xl">
        <h1 className="font-serif text-3xl text-[var(--mundia-ink)] sm:text-4xl">
          Explore the library
        </h1>
        <p className="mt-2 text-sm leading-6 text-[var(--mundia-muted)] sm:text-base">
          Search library books and verified open learning. Read open material at
          its official source.
        </p>
      </header>
      <aside
        className="mt-4 border border-[var(--mundia-line)] bg-[var(--mundia-panel)] px-4 py-3 text-sm leading-6 text-[var(--mundia-ink)]"
        aria-label={viewer ? "Public catalog access" : "Guest access"}
      >
        {viewer ? (
          <p>
            <strong className="font-semibold">
              Browsing the public catalog.
            </strong>{" "}
            Your member account is still active.{" "}
            <Link
              href="/library"
              className="font-semibold text-[var(--mundia-navy)] underline underline-offset-2"
            >
              Return to your library
            </Link>{" "}
            for member actions.
          </p>
        ) : (
          <>
            <p>
              <strong className="font-semibold">Browsing as a guest.</strong>{" "}
              You can explore books, open learning, and course lists.{" "}
              <Link
                href="/sign-in"
                className="font-semibold text-[var(--mundia-navy)] underline underline-offset-2"
              >
                Sign in
              </Link>{" "}
              to borrow, save, review, or request titles.
            </p>
            <p className="mt-1 text-[var(--mundia-muted)]">
              Library books are previews for visitors. Borrowing requires an
              approved member account; verified open learning can be read at its
              official source.
            </p>
          </>
        )}
        <details className="mt-1 text-[var(--mundia-muted)]">
          <summary className="cursor-pointer font-medium text-[var(--mundia-navy)]">
            About file access
          </summary>
          <p className="pt-1">
            Library-hosted files require separate rights and safety approval
            before public delivery.
          </p>
        </details>
      </aside>
      <nav
        aria-label="Guest catalogue sections"
        className="mt-4 flex flex-wrap gap-x-5 border-b border-[var(--mundia-line)] text-sm sm:gap-x-6"
      >
        {[
          { kind: "all" as const, label: "Everything" },
          { kind: "books" as const, label: "Library books" },
          { kind: "resources" as const, label: "Open learning" },
        ].map(({ kind, label }) => (
          <Link
            key={kind}
            href={guestPageHref(
              { ...params, kind, search: "", category: "", available: false },
              1,
            )}
            prefetch={false}
            aria-current={params.kind === kind ? "page" : undefined}
            className="inline-flex min-h-12 items-center border-b-2 border-transparent font-semibold text-[var(--mundia-muted)] hover:text-[var(--mundia-navy)] aria-[current=page]:border-[var(--mundia-navy)] aria-[current=page]:text-[var(--mundia-navy)]"
          >
            {label}
          </Link>
        ))}
      </nav>
      <form action="/guest" className="my-5 flex flex-col gap-2 sm:flex-row">
        <input type="hidden" name="kind" value={params.kind} />
        <label htmlFor="guest-search" className="sr-only">
          Search by title, author, ISBN, or subject
        </label>
        <input
          id="guest-search"
          type="search"
          name="search"
          maxLength={100}
          defaultValue={params.search}
          placeholder="Title, author, ISBN, or subject"
          className="catalog-field min-h-12 min-w-0 flex-1"
        />
        <button type="submit" className="catalog-action min-h-12 px-6">
          Search
        </button>
        {params.search && (
          <Link
            href={guestPageHref({ ...params, search: "" }, 1)}
            prefetch={false}
            className="inline-flex min-h-12 items-center justify-center px-3 text-sm font-semibold text-[var(--mundia-navy)] hover:underline"
          >
            Clear search
          </Link>
        )}
      </form>
      <details
        className="mb-5"
        open={Boolean(params.category || params.available) || undefined}
      >
        <summary className="flex min-h-11 cursor-pointer items-center justify-between border border-[var(--mundia-line)] px-4 text-sm font-semibold text-[var(--mundia-ink)]">
          Filter results
          {(params.category || params.available) && (
            <span className="text-xs text-[var(--mundia-navy)]">Active</span>
          )}
        </summary>
        <form
          action="/guest"
          className="grid gap-3 border border-t-0 border-[var(--mundia-line)] bg-[var(--mundia-surface)] p-4 sm:grid-cols-[minmax(0,1fr)_auto_auto] sm:items-end"
        >
          <input type="hidden" name="kind" value={params.kind} />
          <input type="hidden" name="search" value={params.search} />
          <label className="flex min-w-0 flex-col gap-1 text-sm font-medium text-[var(--mundia-ink)]">
            Subject or category
            <select
              name="category"
              defaultValue={params.category}
              className="catalog-field min-h-11"
            >
              <option value="">All subjects</option>
              {result.categories.map((category) => (
                <option key={category} value={category}>
                  {displayText(category)}
                </option>
              ))}
            </select>
          </label>
          {params.kind === "books" && (
            <label className="inline-flex min-h-11 items-center gap-2 text-sm text-[var(--mundia-ink)]">
              <input
                type="checkbox"
                name="available"
                value="true"
                defaultChecked={params.available}
                className="size-5 accent-[var(--mundia-navy)]"
              />
              Available now
            </label>
          )}
          <button type="submit" className="catalog-page-link min-h-11 px-4">
            Apply filters
          </button>
        </form>
      </details>
      <p className="mb-4 text-sm text-[var(--mundia-muted)]">
        {isResources
          ? "Verified resources, with source and licence information."
          : isAll
            ? "Books and verified open learning, together in one search. Availability changes as copies are borrowed or returned."
            : "Active titles from the library. Availability can change before a request is approved."}
      </p>
      {result.items.length ? (
        <ul className="divide-y divide-[var(--mundia-line)] border-y border-[var(--mundia-line)]">
          {result.items.map((item) => {
            const isResource =
              item.kind === "resource" ||
              (isResources && !("available" in item));
            const href = `/guest/${isResource ? "resources" : "books"}/${item.id}`;
            return (
              <li key={item.id} className="flex gap-4 py-6 sm:gap-6">
                {isResource && "source" in item && "sourceUrl" in item && (
                  <Link
                    href={href}
                    prefetch={false}
                    tabIndex={-1}
                    aria-hidden="true"
                    className="shrink-0"
                  >
                    <LearningResourceCover
                      title={item.title}
                      category={item.category}
                      sourceName={item.source || "Open learning"}
                      sourceUrl={item.sourceUrl || ""}
                      coverUrl={item.coverUrl}
                      coverAlt={item.coverAlt}
                    />
                  </Link>
                )}
                {!isResource && "coverUrl" in item && (
                  <Link
                    href={href}
                    prefetch={false}
                    tabIndex={-1}
                    aria-hidden="true"
                    className="shrink-0"
                  >
                    <BookCover
                      title={item.title}
                      coverColor="#203958"
                      coverImage={guestCover(item.coverUrl)}
                      variant="small"
                    />
                  </Link>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-[var(--mundia-muted)]">
                    {displayText(item.category)}
                  </p>
                  <h2 className="mt-1 font-serif text-xl sm:text-2xl">
                    <Link
                      href={href}
                      prefetch={false}
                      className="text-[var(--mundia-ink)] hover:underline"
                    >
                      {displayText(item.title)}
                    </Link>
                  </h2>
                  <p className="mt-1 text-sm text-[var(--mundia-muted)]">
                    {displayText(item.author || "Author not listed")}
                  </p>
                  <p className="mt-3 max-w-[65ch] line-clamp-2 text-sm leading-6 text-[var(--mundia-muted)]">
                    {displayText(
                      item.description || "View details for more information.",
                    )}
                  </p>
                  <p className="mt-3 text-sm font-medium text-[var(--mundia-navy)]">
                    {isResource
                      ? `${displayText(("source" in item && item.source) || "Open learning")} · ${("license" in item && item.license) || "Open access"}`
                      : "available" in item && item.available
                        ? "Copies available"
                        : "No copies currently available"}
                  </p>
                  {!isResource && (
                    <Link
                      href={
                        viewer
                          ? `/books/${item.id}`
                          : `/sign-in?callbackUrl=${encodeURIComponent(`/books/${item.id}`)}`
                      }
                      className="mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-[var(--mundia-navy)] underline underline-offset-2"
                    >
                      {viewer
                        ? "Member borrowing options"
                        : "Member sign-in required to borrow"}
                    </Link>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <section className="border-y border-[var(--mundia-line)] py-12">
          <h2 className="font-serif text-2xl">
            {params.search
              ? isAll
                ? "No matching books or resources"
                : isResources
                  ? "No matching resources"
                  : "No matching titles"
              : "No titles to preview yet"}
          </h2>
          <p className="mt-3 text-[var(--mundia-muted)]">
            {params.search
              ? "Try a shorter title or an author’s surname, or clear your search."
              : "Try the other catalogue section or come back later."}
          </p>
          {params.search && params.kind === "books" && (
            <p className="mt-3 text-sm text-[var(--mundia-muted)]">
              Can’t find a title?{" "}
              <Link
                href={`/sign-in?callbackUrl=${encodeURIComponent("/my-library")}`}
                className="font-semibold text-[var(--mundia-navy)] hover:underline"
              >
                Sign in to request that library staff consider it.
              </Link>
            </p>
          )}
        </section>
      )}
      <nav
        aria-label="Guest catalogue pages"
        className="mt-6 flex flex-wrap items-center justify-between gap-4 text-sm"
      >
        {params.cursor ? (
          <Link
            href={guestPageHref(params, 1)}
            prefetch={false}
            className="catalog-page-link min-h-11 px-4"
          >
            First results
          </Link>
        ) : params.page > 1 ? (
          <Link
            href={guestPageHref(params, params.page - 1)}
            prefetch={false}
            className="catalog-page-link min-h-11 px-4"
          >
            Previous
          </Link>
        ) : (
          <span />
        )}
        <span className="text-[var(--mundia-muted)]">
          {params.cursor ? "More titles" : `Page ${params.page}`}
        </span>
        {result.nextCursor ? (
          <Link
            href={guestCursorHref(params, result.nextCursor)}
            prefetch={false}
            className="catalog-page-link min-h-11 px-4"
          >
            More results
          </Link>
        ) : result.hasMore && params.page < GUEST_MAX_PAGE ? (
          <Link
            href={guestPageHref(params, params.page + 1)}
            prefetch={false}
            className="catalog-page-link min-h-11 px-4"
          >
            Next
          </Link>
        ) : (
          <span />
        )}
      </nav>
    </div>
  );
}
