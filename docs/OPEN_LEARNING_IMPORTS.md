# Open Learning publication

Open Learning shows only `VERIFIED` resource records. The Ebook Foundation
catalog is a useful discovery list, but its CC BY licence covers the list,
not every book it links to. A free-to-read link is not evidence that a book
may be republished or offered as a verified open resource.

Where a source publishes a real book cover, the catalogue displays that
cover from the verified official host. Documentation projects usually have no
per-page book cover; the interface shows their official source artwork
instead. The source artwork currently comes from the [OWASP Cheat Sheet Series](https://cheatsheetseries.owasp.org/assets/OWASP_Logo.svg),
[Kubernetes](https://kubernetes.io/icons/apple-touch-icon-256x256.png), and
[Rocky Linux documentation](https://docs.rockylinux.org/assets/logo.png).
The app stores resized WebP versions locally so visitors do not make a third
party image request just to browse the catalogue. It does not describe a
project logo as a title-specific cover.
Official cover links can fail when a publisher blocks direct image requests.
The catalogue then labels the cover unavailable while keeping the verified
resource and its source link accessible. NASA Technical Reports use their
[Internet Archive item previews](https://archive.org/services/img/nasa_techdoc_19670028324)
as actual source scans.

The local review queue inspected on 3 December 2026 contained 98 Ebook
Foundation records: 91 lacked an explicit per-book allowlisted licence and
seven stated a licence outside the allowlist. These are local development
counts, not a claim about the production database. They remain hidden pending
individual review. Staff can approve a record in `/admin/learning-resources`
only after recording the exact resource's allowed licence, an HTTPS evidence
URL, and a reason. The decision and reviewer are audited. Do not bulk-update
`verification_status` in SQL.

## Publish already verified source collections

The `Verified Learning Resource Import` GitHub Action supports OWASP Cheat
Sheet Series, Kubernetes Documentation, and Rocky Linux Documentation. Each
adapter fetches official source pages, checks the source's licence evidence,
and imports metadata that links back to the official host. No third-party
files are copied into this application.

1. Run the action with a source and `apply=false`. Read the dry-run summary
   and copy its exact 64-character revision.
2. Run the same action with `apply=true` and that revision. The production
   job requires the configured `DATABASE_URL` secret and re-fetches the
   source. It fails if the source changed after review.
3. Check the action result and `/guest?kind=resources`. The import is bounded
   and idempotent for a source revision.

The local dry-runs on 3 December 2026 found 143 verified OWASP guides, 15
verified Kubernetes guides, and two verified Rocky Linux guides. Source
content can change, so always use the revision from the current dry-run.
