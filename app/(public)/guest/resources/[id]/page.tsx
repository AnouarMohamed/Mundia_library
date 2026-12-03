import Link from "next/link";
import { notFound } from "next/navigation";
import { getGuestResource } from "@/lib/guest/catalog";
import { formatLearningResourceText as displayText } from "@/lib/learning-resources/display-text";
import { guestExternalHref } from "@/lib/guest/params";
import CitationActions from "@/components/CitationActions";
import SaveTitleForm from "@/components/SaveTitleForm";
import ReportResourceForm from "@/components/ReportResourceForm";
import { LearningResourceCover } from "@/components/LearningResourceCover";
import { getApprovedPublicViewer } from "@/lib/security/public-viewer";

export default async function GuestResourcePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resource = await getGuestResource((await params).id);
  if (!resource) notFound();
  const viewer = await getApprovedPublicViewer();
  const sourceUrl = guestExternalHref(resource.sourceUrl);
  const downloadUrl = guestExternalHref(resource.downloadUrl);
  const readUrl = guestExternalHref(resource.readUrl);
  const licenseUrl = guestExternalHref(resource.licenseUrl);
  return (
    <article className="mx-auto max-w-3xl">
      <Link
        href="/guest?kind=resources"
        prefetch={false}
        className="inline-flex min-h-11 items-center text-sm font-semibold text-[var(--mundia-navy)] hover:underline"
      >
        Back to open learning
      </Link>
      <header className="mt-5 flex flex-col gap-6 border-b border-[var(--mundia-line)] pb-7 sm:flex-row sm:items-start">
        <LearningResourceCover
          title={resource.title}
          category={resource.category}
          sourceName={resource.source}
          sourceUrl={resource.sourceUrl}
          coverUrl={resource.coverUrl}
          coverAlt={resource.coverAlt}
          size="detail"
        />
        <div className="min-w-0">
          <p className="text-sm text-[var(--mundia-muted)]">
            {displayText(resource.category)}
          </p>
          <h1 className="mt-2 break-words font-serif text-3xl sm:text-4xl">
            {displayText(resource.title)}
          </h1>
          <p className="mt-3 text-[var(--mundia-muted)]">
            {displayText(resource.author || "Author not listed")}
          </p>
        </div>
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
              {sourceUrl ? (
                <a
                  href={sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:underline"
                >
                  {displayText(resource.source)}
                </a>
              ) : (
                displayText(resource.source)
              )}
            </dd>
          </div>
          <div>
            <dt className="font-semibold">Licence</dt>
            <dd className="mt-1 text-[var(--mundia-muted)]">
              {licenseUrl ? (
                <a
                  href={licenseUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:underline"
                >
                  {resource.license}
                </a>
              ) : (
                resource.license
              )}
            </dd>
          </div>
          <div>
            <dt className="font-semibold">Language</dt>
            <dd className="mt-1 text-[var(--mundia-muted)]">
              {resource.language || "Not listed"}
            </dd>
          </div>
        </dl>
        <div className="mt-7 flex flex-wrap gap-3">
          {downloadUrl && (
            <a
              href={downloadUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="catalog-action inline-flex min-h-12 items-center px-5"
            >
              Download from {displayText(resource.source)}
            </a>
          )}
          {readUrl && (
            <a
              href={readUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="catalog-page-link inline-flex min-h-12 items-center px-5"
            >
              Read at official source
            </a>
          )}
          {!downloadUrl && !readUrl && sourceUrl && (
            <a
              href={sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="catalog-page-link inline-flex min-h-12 items-center px-5"
            >
              Open official source
            </a>
          )}
        </div>
        <p className="mt-4 max-w-[70ch] text-sm leading-6 text-[var(--mundia-muted)]">
          This verified open resource is available to visitors. Follow its
          licence and attribution terms when you use it. Borrowing,
          reservations, reviews, and saved titles require member sign-in.
        </p>
        <CitationActions
          record={{
            title: resource.title,
            author: resource.author,
            source: resource.source,
            url: readUrl || sourceUrl,
            type: "ELEC",
          }}
        />
        {viewer ? (
          <>
            <SaveTitleForm id={resource.id} kind="resource" />
            <ReportResourceForm resourceId={resource.id} />
          </>
        ) : (
          <Link
            href={`/sign-in?callbackUrl=${encodeURIComponent(`/guest/resources/${resource.id}`)}`}
            className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-[var(--mundia-navy)] hover:underline"
          >
            Sign in for member features
          </Link>
        )}
      </section>
    </article>
  );
}
