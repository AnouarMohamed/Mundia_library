import Link from "next/link";
import { notFound } from "next/navigation";
import { getGuestResource } from "@/lib/guest/catalog";
import { formatLearningResourceText as displayText } from "@/lib/learning-resources/display-text";

export default async function GuestResourcePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resource = await getGuestResource((await params).id);
  if (!resource) notFound();
  return (
    <article className="mx-auto max-w-3xl">
      <Link
        href="/guest?kind=resources"
        prefetch={false}
        className="inline-flex min-h-11 items-center text-sm font-semibold text-[var(--mundia-navy)] hover:underline"
      >
        Back to open learning
      </Link>
      <header className="mt-5 border-b border-[var(--mundia-line)] pb-7">
        <p className="text-sm text-[var(--mundia-muted)]">
          {displayText(resource.category)}
        </p>
        <h1 className="mt-2 break-words font-serif text-3xl sm:text-4xl">
          {displayText(resource.title)}
        </h1>
        <p className="mt-3 text-[var(--mundia-muted)]">
          {displayText(resource.author || "Author not listed")}
        </p>
      </header>
      <section className="py-7">
        <h2 className="font-serif text-2xl">About this resource</h2>
        <p className="mt-3 max-w-[70ch] whitespace-pre-line text-sm leading-7 text-[var(--mundia-muted)]">
          {displayText(resource.description || "No description is listed.")}
        </p>
        <dl className="mt-6 space-y-3 text-sm">
          <div>
            <dt className="font-semibold">Source</dt>
            <dd className="mt-1 text-[var(--mundia-muted)]">
              {displayText(resource.source)}
            </dd>
          </div>
          <div>
            <dt className="font-semibold">Licence</dt>
            <dd className="mt-1 text-[var(--mundia-muted)]">
              {resource.license}
            </dd>
          </div>
          <div>
            <dt className="font-semibold">Language</dt>
            <dd className="mt-1 text-[var(--mundia-muted)]">
              {resource.language || "Not listed"}
            </dd>
          </div>
        </dl>
        <p className="mt-7 text-sm leading-6 text-[var(--mundia-muted)]">
          Sign in as a library member to view source links and download options.
          Access remains subject to the resource’s licence.
        </p>
        <Link
          href="/sign-in"
          className="catalog-action mt-4 inline-flex min-h-12 items-center px-5"
        >
          Sign in to access resource
        </Link>
      </section>
    </article>
  );
}
