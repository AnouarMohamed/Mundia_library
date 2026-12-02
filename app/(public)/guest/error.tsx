"use client";

import Link from "next/link";

export default function GuestError({ reset }: { reset: () => void }) {
  return (
    <section className="py-10">
      <h1 className="font-serif text-2xl">
        The guest catalogue is temporarily unavailable
      </h1>
      <p className="mt-3 max-w-xl leading-7 text-[var(--mundia-muted)]">
        Please try again shortly. You can still read about the project or return
        to member sign-in.
      </p>
      <div className="mt-5 flex flex-wrap items-center gap-5">
        <button onClick={reset} className="catalog-action min-h-12 px-5">
          Try again
        </button>
        <Link
          href="/about"
          className="inline-flex min-h-11 items-center text-sm font-semibold text-[var(--mundia-navy)] hover:underline"
        >
          About the project
        </Link>
      </div>
    </section>
  );
}
