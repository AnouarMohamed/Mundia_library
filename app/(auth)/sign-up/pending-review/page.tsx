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
          Library staff will review your request. Member actions stay unavailable
          until an administrator approves your account.
        </p>
      </div>
      <Link
        href="/sign-in"
        className="inline-flex min-h-11 items-center font-semibold text-[var(--mundia-navy)] hover:underline"
      >
        Return to sign in
      </Link>
    </section>
  );
}
