import Link from "next/link";

export default function SiteFooter() {
  return (
    <footer className="mt-12 border-t border-[var(--mundia-line)] py-6 text-sm text-[var(--mundia-muted)]">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <p>Mundiatheque · Built for learning.</p>
        <nav
          aria-label="Project information"
          className="flex flex-wrap gap-x-6 gap-y-1"
        >
          <Link
            href="/about#thanks"
            className="inline-flex min-h-11 items-center hover:underline"
          >
            Special thanks
          </Link>
          <Link
            href="/about#contact"
            className="inline-flex min-h-11 items-center hover:underline"
          >
            Contact maintainers
          </Link>
        </nav>
      </div>
    </footer>
  );
}
