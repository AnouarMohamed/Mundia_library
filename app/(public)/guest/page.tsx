import Link from "next/link";
import BookCover from "@/components/BookCover";
import { listGuestCatalog } from "@/lib/guest/catalog";
import {
  guestCover,
  guestPageHref,
  GUEST_MAX_PAGE,
  parseGuestParams,
} from "@/lib/guest/params";
import { formatLearningResourceText as displayText } from "@/lib/learning-resources/display-text";

export const runtime = "nodejs";

export default async function GuestPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = parseGuestParams(await searchParams);
  const result = await listGuestCatalog(params);
  const isResources = params.kind === "resources";
  return (
    <div>
      <header className="max-w-2xl">
        <h1 className="font-serif text-3xl sm:text-4xl">
          A place to discover your next read
        </h1>
        <p className="mt-3 text-base leading-7 text-[var(--mundia-muted)]">
          Browse library books and verified open learning resources. No account
          is needed to explore.
        </p>
      </header>
      <nav
        aria-label="Guest catalogue sections"
        className="mt-6 flex flex-wrap gap-x-6 border-b border-[var(--mundia-line)] text-sm"
      >
        {[
          { kind: "books" as const, label: "Library books" },
          { kind: "resources" as const, label: "Open learning" },
        ].map(({ kind, label }) => (
          <Link
            key={kind}
            href={guestPageHref({ ...params, kind, search: "" }, 1)}
            prefetch={false}
            aria-current={params.kind === kind ? "page" : undefined}
            className="inline-flex min-h-12 items-center border-b-2 border-transparent font-semibold text-[var(--mundia-muted)] hover:text-[var(--mundia-navy)] aria-[current=page]:border-[var(--mundia-navy)] aria-[current=page]:text-[var(--mundia-navy)]"
          >
            {label}
          </Link>
        ))}
      </nav>
      <form action="/guest" className="my-6 flex flex-col gap-3 sm:flex-row">
        <input type="hidden" name="kind" value={params.kind} />
        <label htmlFor="guest-search" className="sr-only">
          Search by title or author
        </label>
        <input
          id="guest-search"
          type="search"
          name="search"
          maxLength={100}
          defaultValue={params.search}
          placeholder="Search by title or author"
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
      <p className="mb-4 text-sm text-[var(--mundia-muted)]">
        {isResources
          ? "Verified resources, with source and licence information."
          : "Active titles from the library. Availability can change before a request is approved."}
      </p>
      {result.items.length ? (
        <ul className="divide-y divide-[var(--mundia-line)] border-y border-[var(--mundia-line)]">
          {result.items.map((item) => {
            const href = `/guest/${isResources ? "resources" : "books"}/${item.id}`;
            return (
              <li key={item.id} className="flex gap-4 py-6 sm:gap-6">
                {"coverUrl" in item && (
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
                    {"license" in item
                      ? `${displayText(item.source)} · ${item.license}`
                      : "available" in item && item.available
                        ? "Available to members"
                        : "Currently unavailable"}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <section className="border-y border-[var(--mundia-line)] py-12">
          <h2 className="font-serif text-2xl">
            {params.search ? "No matching titles" : "No titles to preview yet"}
          </h2>
          <p className="mt-3 text-[var(--mundia-muted)]">
            {params.search
              ? "Try a shorter title or an author’s surname, or clear your search."
              : "Try the other catalogue section or come back later."}
          </p>
        </section>
      )}
      <nav
        aria-label="Guest catalogue pages"
        className="mt-6 flex flex-wrap items-center justify-between gap-4 text-sm"
      >
        {params.page > 1 ? (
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
        <span className="text-[var(--mundia-muted)]">Page {params.page}</span>
        {result.hasMore && params.page < GUEST_MAX_PAGE ? (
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
