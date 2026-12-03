# Open Learning publication

Open Learning shows only `VERIFIED` resource records. The Ebook Foundation
catalog is a useful discovery list, but its CC BY licence covers the list,
not every book it links to. A free-to-read link is not evidence that a book
may be republished or offered as a verified open resource.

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
