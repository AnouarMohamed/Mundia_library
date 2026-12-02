import Link from "next/link";
import config from "@/lib/config";

const publicFeatures = [
  { title: "Library books", description: "Search the full catalogue and check which books are available.", href: "/guest?kind=books", action: "Browse books" },
  { title: "Open learning", description: "Read verified resources from their official sources, with licence details.", href: "/guest?kind=resources", action: "Explore resources" },
  { title: "Course reading lists", description: "Find books and resources recommended by library staff for your course.", href: "/courses", action: "View course lists" },
  { title: "Citations", description: "Copy a citation or export an RIS file from a title's details page.", href: "/guest", action: "Find a title" },
];

const memberFeatures = [
  { title: "Save titles", description: "Keep a private list of books and resources to revisit.", href: "/sign-in?callbackUrl=%2Fmy-library" },
  { title: "Request a missing book", description: "Suggest a title and follow the library's response.", href: "/sign-in?callbackUrl=%2Fmy-library" },
  { title: "Report a resource link", description: "Flag a broken or mismatched source for staff review.", href: "/sign-in" },
];

export default function FeaturesPage() {
  return (
    <article className="mx-auto max-w-4xl">
      <header className="max-w-2xl border-b border-[var(--mundia-line)] pb-5">
        <h1 className="font-serif text-3xl text-[var(--mundia-ink)] sm:text-4xl">What you can do here</h1>
        <p className="mt-2 text-sm leading-6 text-[var(--mundia-muted)] sm:text-base">Explore the library without an account. Sign in when you want to borrow, save, or request a title.</p>
      </header>

      {config.env.guestAccessEnabled && (
        <section className="mt-7" aria-labelledby="public-features-title">
          <h2 id="public-features-title" className="font-serif text-2xl text-[var(--mundia-ink)]">Open to everyone</h2>
          <ul className="mt-3 divide-y divide-[var(--mundia-line)] border-y border-[var(--mundia-line)]">
            {publicFeatures.map((feature) => (
              <li key={feature.title} className="py-4 sm:grid sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-6">
                <div>
                  <h3 className="text-base font-semibold text-[var(--mundia-ink)]">{feature.title}</h3>
                  <p className="mt-1 text-sm leading-6 text-[var(--mundia-muted)]">{feature.description}</p>
                </div>
                <Link href={feature.href} className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-[var(--mundia-navy)] hover:underline sm:mt-0">{feature.action}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-8" aria-labelledby="member-features-title">
        <h2 id="member-features-title" className="font-serif text-2xl text-[var(--mundia-ink)]">With a member account</h2>
        <ul className="mt-3 divide-y divide-[var(--mundia-line)] border-y border-[var(--mundia-line)]">
          {memberFeatures.map((feature) => (
            <li key={feature.title} className="py-4 sm:grid sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-6">
              <div>
                <h3 className="text-base font-semibold text-[var(--mundia-ink)]">{feature.title}</h3>
                <p className="mt-1 text-sm leading-6 text-[var(--mundia-muted)]">{feature.description}</p>
              </div>
              <Link href={feature.href} className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-[var(--mundia-navy)] hover:underline sm:mt-0">Sign in</Link>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm leading-6 text-[var(--mundia-muted)]">Library-hosted files require separate rights and safety approval before they can be public.</p>
      </section>
    </article>
  );
}
