import Link from "next/link";

export default function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-[var(--mundia-line)] py-6 sm:py-8">
      <nav
        aria-label="Footer navigation"
        className="flex w-full items-center justify-between gap-4"
      >
        <Link
          href="/about#thanks"
          className="inline-flex min-h-11 items-center whitespace-nowrap text-sm font-medium text-[var(--mundia-navy)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--mundia-navy)]"
        >
          Special thanks
        </Link>
        <Link
          href="/about#contact"
          className="inline-flex min-h-11 items-center whitespace-nowrap text-sm font-medium text-[var(--mundia-navy)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--mundia-navy)]"
        >
          Contact maintainers
        </Link>
      </nav>
    </footer>
  );
}
