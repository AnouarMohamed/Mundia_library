# Public exploration and maintainer information

## Design decision

Visitors enter through **Continue as guest** on sign-in and browse `/guest`.
This is an anonymous, read-only catalogue, not an authenticated guest account.
No shared credentials, new role, database user, or authentication cookie is created.
Member and administrator guards remain authoritative for every privileged action.
The legacy `/api/books`, `/api/books/:id`, `/api/books/genres`, and
`/api/books/recommendations` endpoints now require an approved member too;
they return full member-facing catalogue records, so they must not become an
alternative to the restricted public projection. API clients and benchmarks
must provide a member session cookie.
`BENCH_SESSION_COOKIE` and `LOADTEST_SESSION_COOKIE` provide it for remote
performance checks. The isolated CI benchmark scripts can issue a 15-minute
fixture session only with `ALLOW_TEST_FIXTURES=true`, a loopback HTTP server,
a loopback database, a signing secret, and a nonproduction application tier.
The server still checks that the seeded member exists and is approved.

The public query boundary selects an explicit set of bibliographic fields from
active books and VERIFIED learning resources. It never reads users, loans,
reviews, administrative notes, audit actors, ingestion records, or private asset
locations. Physical stock is represented as availability, not exact inventory.
Resource downloads and account workflows require member sign-in.

## Risks and controls

| Risk | Control |
| --- | --- |
| Guest becomes a member by accident | Separate route group and query module; no auth-provider changes or guest identity |
| Personal or operational data leaks through HTML or RSC | Explicit projections and a small public DTO; no member components or queries |
| Hidden or unverified material becomes public | Publication predicate on lists and direct detail lookups; invalid IDs rejected before SQL |
| Public search overloads the database | Shared 60 requests/minute admission, including HEAD and prefetch; fixed 12-item pages, bounded search and pagination, existing pool and SQL timeouts |
| URL parameters inject SQL or grow caches | Parameterized SQL, escaped LIKE wildcards, finite integer validation; no persistent search cache |
| Public traffic bypasses admission | Explicit guest middleware matcher, including prefetch; unavailable admission fails closed in protected deployments |
| Guest submits a mutation | Guest routes reject methods other than GET/HEAD; existing member API/action guards remain required |
| Third-party content executes code | React text rendering, existing CSP, restricted cover URLs; no embedded widgets, uploads, contact forms, or payment scripts |
| Contact feature attracts spam or exposes email | Link to repository issue tracker; no public inbox or message storage; private security-report link |
| Incorrect attribution | Human contributors deduplicated from Git history; no commit email addresses published; Houda Benjdida added at maintainer request |

`GUEST_ACCESS_ENABLED=false` hides the entry point and returns 404 for guest pages.
Normal deployment admission configuration is still required. Trusted proxy
headers must be overwritten by the ingress. This limit reduces abuse but does
not prevent distributed scraping; active bibliographic information is public by design.
No database migrations or changes to identity providers are needed.

## Product opportunities considered before implementation

1. Curated reading paths by subject, with source and licence evidence. Reuse the
   verified catalogue; add editorial ownership before publishing collections.
2. Private member reading lists. Keep saved titles separate from borrow history,
   with explicit ownership checks and a clear deletion path.
3. Availability alerts. Use opt-in notifications, deduplication, and cancellation;
   never reveal the identity of the current borrower.
4. Better discovery across physical and open resources. Preserve rights and
   availability distinctions, and measure search relevance before adding AI.

These are proposed follow-ups. This change implements guest exploration,
acknowledgments, and contact options. Financial support was removed at the
maintainer's request.

## Verification

Check public SQL projections, publication filters, query bounds, disabled mode,
prefetch admission, rejected mutations, and anonymous member API denial. Browser
checks cover entry, search, detail, navigation, mobile overflow, acknowledgments,
and protected account routes. Production build budgets apply to `/guest` too.

Verified locally on 2026-12-02 with Node.js 24.17.0 and an isolated PostgreSQL 18
database: all 322 unit tests, lint, TypeScript, CI contracts, and production
build budgets passed. Desktop and mobile browser checks passed for guest
exploration, anonymous API denial, rejected commands, disabled-mode direct and
prefetched URLs, acknowledgments, and contributor order. A member sign-in and
admin-denial check passed against the production build. Real PostgreSQL-backed
admission returned 429 and Retry-After at the guest budget, including HEAD
requests; a genuine RSC prefetch was admitted. No live deployment or data was used.
