import type { Metadata } from "next";
import { contributors, projectLinks } from "@/lib/site-info";

export const metadata: Metadata = {
  title: "About & acknowledgments | Mundiatheque",
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  return (
    <article className="mx-auto max-w-6xl text-[var(--mundia-ink)]">
      <header className="max-w-3xl">
        <p className="text-sm font-medium text-[var(--mundia-muted)]">
          The people behind the library
        </p>
        <h1 className="mt-2 font-serif text-3xl sm:text-4xl">
          Made for a community of learners
        </h1>
        <p className="mt-4 max-w-[65ch] leading-7 text-[var(--mundia-muted)]">
          Mundiatheque helps the Mundiapolis community discover books, explore
          verified learning resources, and manage library borrowing. Anouar
          Mohamed maintains the project with the help of its contributors.
        </p>
      </header>
      <div className="mt-10 grid gap-10 md:grid-cols-2 md:gap-12">
        <section
          id="thanks"
          className="scroll-mt-6 border-t border-[var(--mundia-line)] pt-7"
        >
          <h2 className="font-serif text-2xl">Special thanks</h2>
          <p className="mt-3 leading-7 text-[var(--mundia-muted)]">
            Thank you to everyone who helped build, test, and improve the
            library.
          </p>
          <h3 className="mt-6 text-base font-semibold">Project contributors</h3>
          <ul className="mt-2 grid gap-x-6 xl:grid-cols-2">
            {contributors.map((name) => (
              <li
                key={name}
                className="border-b border-[var(--mundia-line)] py-3"
              >
                {name}
              </li>
            ))}
          </ul>
          <a
            href={projectLinks.contributors}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-flex min-h-11 items-center font-semibold text-[var(--mundia-navy)] hover:underline"
          >
            View contributor history on GitHub{" "}
            <span className="sr-only">(opens a new tab)</span>
          </a>
        </section>
        <section
          id="contact"
          className="scroll-mt-6 border-t border-[var(--mundia-line)] pt-7"
        >
          <h2 className="font-serif text-2xl">Contact maintainers</h2>
          <p className="mt-3 leading-7 text-[var(--mundia-muted)]">
            Found a problem or have an idea? Open an issue on the project’s
            GitHub repository. You will need a GitHub account. Include the page
            and what happened, and leave out passwords, student IDs, and private
            account details.
          </p>
          <a
            href={projectLinks.contact}
            target="_blank"
            rel="noopener noreferrer"
            className="catalog-action mt-5 inline-flex min-h-12 items-center px-5"
          >
            Contact maintainers on GitHub{" "}
            <span className="sr-only">(opens a new tab)</span>
          </a>
          <p className="mt-5 text-sm leading-6 text-[var(--mundia-muted)]">
            For a security concern, use{" "}
            <a
              href={projectLinks.security}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-[var(--mundia-navy)] underline underline-offset-4"
            >
              GitHub’s private vulnerability reporting{" "}
              <span className="sr-only">(opens a new tab)</span>
            </a>{" "}
            if enabled for the repository. For borrowing and account approval,
            contact your university library directly.
          </p>
        </section>
      </div>
    </article>
  );
}
