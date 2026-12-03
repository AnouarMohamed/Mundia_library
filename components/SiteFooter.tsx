import Link from "next/link";

export default function SiteFooter() {
  return (
    <footer className="mt-auto pt-12">
      <div className="border-t border-[var(--mundia-line)] py-5 sm:py-6">
        <p className="mb-2 text-xs font-medium text-[var(--mundia-muted)]">
          Project information
        </p>
        <nav aria-label="Project information" className="flex flex-col sm:flex-row sm:gap-8">
          <Link
            href="/about#thanks"
            className="flex min-h-11 items-center border-b border-[var(--mundia-line)] text-sm font-semibold text-[var(--mundia-navy)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--mundia-navy)] sm:border-b-0"
          >
            Special thanks
          </Link>
          <Link
            href="/about#contact"
            className="flex min-h-11 items-center text-sm font-semibold text-[var(--mundia-navy)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--mundia-navy)]"
          >
            Contact maintainers
          </Link>
        </nav>
      </div>
    </footer>
  );
}
