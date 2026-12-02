import Link from "next/link";
import config from "@/lib/config";

const features = [
  { title: "Browse the full catalogue", description: "Search books by title, author, ISBN, publisher, and subject, then filter by availability.", href: "/guest?kind=books", guest: true },
  { title: "Open learning resources", description: "Read or download verified open resources from their official source, with licence and source details.", href: "/guest?kind=resources", guest: true },
  { title: "Course reading lists", description: "Explore staff-published course lists built from library books and verified open resources.", href: "/courses", guest: true },
  { title: "Citations and RIS export", description: "Copy a citation or export a portable RIS file from book and resource details.", href: "/guest", guest: true },
  { title: "Private saved titles", description: "Keep a personal reading list of books and open resources in your member space.", href: "/sign-in?callbackUrl=%2Fmy-library", guest: false },
  { title: "Missing title requests", description: "Ask library staff to consider a book and follow the review or suggested alternative.", href: "/sign-in?callbackUrl=%2Fmy-library", guest: false },
  { title: "Resource link reports", description: "Members can flag a broken or mismatched open resource for staff review.", href: "/sign-in", guest: false },
];

export default function FeaturesPage() {
  const visible = features.filter((feature) => config.env.guestAccessEnabled || !feature.guest);
  return <article className="mx-auto max-w-5xl">
    <header className="mb-8 max-w-3xl border-b border-[var(--mundia-line)] pb-6"><p className="text-sm font-medium text-[var(--mundia-gold-strong)]">Library guide</p><h1 className="mt-1 font-serif text-3xl text-[var(--mundia-ink)] sm:text-4xl">What you can do here</h1><p className="mt-3 text-sm leading-7 text-[var(--mundia-muted)]">Explore books, open learning, course readings, and tools for keeping your study materials together.</p><p className="mt-3 text-sm leading-6 text-[var(--mundia-muted)]">Visitors can browse published information and open resources. Borrowing, reservations, saving titles, and requesting books require member sign-in for account security. Library-hosted files require separate rights and safety approval before public delivery.</p></header>
    <ul className="grid gap-4 md:grid-cols-2">{visible.map((feature) => <li key={feature.title} className="flex flex-col border border-[var(--mundia-line)] bg-[var(--mundia-surface)] p-5"><h2 className="font-serif text-xl text-[var(--mundia-ink)]">{feature.title}</h2><p className="mt-2 flex-1 text-sm leading-6 text-[var(--mundia-muted)]">{feature.description}</p><Link href={feature.href} className="mt-4 inline-flex min-h-11 items-center font-semibold text-[var(--mundia-navy)] hover:underline">{feature.guest ? "Explore" : "Sign in to use this feature"}</Link></li>)}</ul>
  </article>;
}
