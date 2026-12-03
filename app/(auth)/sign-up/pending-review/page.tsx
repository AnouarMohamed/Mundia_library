import Link from "next/link";

export const metadata = {
  title: "Waiting for library review | Mundiapolis Library",
  robots: { index: false, follow: false },
};

export default function StudentPendingReviewPage() {
  return (
    <section className="space-y-5">
      <div>
        <p className="text-sm font-medium text-[var(--mundia-success-strong)]">
          Email verified
        </p>
        <h1 className="mt-1 font-serif text-3xl text-[var(--mundia-ink)]">
          Your account is awaiting review
        </h1>
        <p className="mt-2 text-sm leading-6 text-[var(--mundia-muted)]">
          Library staff will review your request. You can browse books, course
          reading lists, and verified open learning while you wait. Borrowing,
          saving, and other member actions become available after approval.
        </p>
      </div>
      <Link
        href="/guest"
        className="inline-flex min-h-11 items-center bg-[var(--mundia-navy)] px-5 font-semibold text-white hover:bg-[var(--mundia-navy-strong)]"
      >
        Explore as a guest
      </Link>
    </section>
  );
}
