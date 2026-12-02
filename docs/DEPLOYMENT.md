# Deployment

Vercel is the current public deployment path for the Next.js migration shell.
CI also produces OCI images for that shell, the Kotlin Web BFF, and all five
domain services. The target AWS/EKS platform under `platform/` is reviewable
infrastructure code, not a deployed environment. Do not describe the system as
running on Kubernetes or AWS until the blockers and evidence in that directory
are resolved.

Deployments must preserve one public origin: static SPA paths and BFF paths
(`/api`, `/oauth2`, and `/login`) are routed at the edge, while uncut routes may
continue to the legacy shell during migration. A browser must never receive a
domain-service OAuth token or address a service directly.

## Deployment Prerequisites

Every production deployment needs:

- A PostgreSQL database.
- A stable public URL.
- Production auth secret.
- Production environment variables.
- Applied schema changes.
- At least one approved admin user.
- Either pre-provisioned OIDC issuer/subject mappings or approved invite-only
  local accounts with rotated passwords.
- Monitoring access to application logs and database health.

## Required Production Environment

Minimum:

```bash
APP_ENV=production
AUTH_MODE=oidc
DATABASE_URL=
RATE_LIMIT_BACKEND=postgres
NEXTAUTH_SECRET=
NEXTAUTH_URL=
AUTH_TRUST_HOST=true
ENABLE_LOCAL_CREDENTIALS=false
OIDC_ISSUER=https://identity.example.edu/exact-tenant
OIDC_CLIENT_ID=
OIDC_CLIENT_SECRET=
OIDC_ALLOWED_EMAIL_DOMAINS=student.example.edu,staff.example.edu
NEXT_PUBLIC_API_ENDPOINT=
NEXT_PUBLIC_PROD_API_ENDPOINT=
```

If an institutional OIDC client is not yet available, protected deployments
may use the explicit invitation-only mode below. It preserves production rate
limits and disables both public signup and fixture provisioning:

```bash
APP_ENV=production
AUTH_MODE=local
ENABLE_LOCAL_CREDENTIALS=true
ALLOW_PUBLIC_SIGNUP=false
ALLOW_TEST_FIXTURES=false
```

Self-service student registration is a separate, opt-in local-auth flow. To
enable it for a protected deployment, use the Mundiapolis domain allowlist and
configure a verified mail sender and provider before setting the flag:

```bash
ENABLE_VERIFIED_STUDENT_SIGNUP=true
STUDENT_EMAIL_DOMAINS=mundiapolis.ma
STUDENT_REGISTRATION_SENDER_EMAIL=library@example.ma
BREVO_API_KEY= # or configure RESEND_TOKEN
```

Email verification only confirms control of the mailbox. Students still
provide their University ID, and administrators must approve each pending
account. Student cards are not collected by this flow. Leave the feature off
until transactional email delivery and the exact student domain are verified.

Do not configure any `OIDC_*` value in local mode. Rotate every standing
password before exposure to public traffic and migrate to `AUTH_MODE=oidc`
when the institutional client is approved.

Recommended for full product behavior:

```bash
NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT=
IMAGEKIT_PRIVATE_KEY=
UPSTASH_REDIS_URL=
UPSTASH_REDIS_TOKEN=
QSTASH_URL=
QSTASH_TOKEN=
QSTASH_CURRENT_SIGNING_KEY=
QSTASH_NEXT_SIGNING_KEY=
BREVO_API_KEY=
BREVO_SENDER_EMAIL=
BREVO_SENDER_NAME=Mundiapolis Library
RESEND_TOKEN=
ENABLE_WORKFLOWS=true
```

Keep `ENABLE_WORKFLOWS=false` until QStash signing keys and email are verified.
When an owned Redis service is unavailable, set
`RATE_LIMIT_BACKEND=postgres`; migration `0013` provides the distributed
security-budget table and Redis becomes an optional cache. The middleware uses
the stable Node.js runtime so this PostgreSQL fallback protects API routes and
Server Actions at the same request boundary. Place a managed WAF and volumetric
DDoS service in front of the deployment as a separate infrastructure control.

## Option 1: Vercel

Vercel is the preferred hosted target for the current app.

### Setup

1. Import the GitHub repository into Vercel.
2. Set the framework preset to Next.js.
3. Configure production and preview environment variables.
4. Connect the production domain.
5. Confirm Node.js version compatibility with the project and CI.

### Build

Vercel runs:

```bash
npm run build
```

The app uses `output: "standalone"` in `next.config.mjs`, but Vercel manages runtime packaging automatically.

### Database Migration

Do not rely on Vercel app startup to mutate production schema.

If an existing production database predates the canonical Drizzle ledger,
first run the guarded baseline preflight. It verifies the exact legacy tables,
columns, and enums and refuses a non-empty ledger:

```bash
DATABASE_URL="production-url" npm run db:baseline-existing
DATABASE_URL="production-url" npm run db:baseline-existing -- \
  --apply --confirm-existing-schema
```

Never use the baseline command for a fresh database or to bypass a failed
migration. It records only the four reviewed legacy entries; normal migration
then applies hardening migration `0008` and every later migration.

Preferred production migration flow:

1. Review generated SQL or Drizzle schema diff from `migrations/postgres`.
2. Take or confirm a database backup.
3. Apply schema changes from a controlled environment:

```bash
DATABASE_URL="production-url" npm run db:migrate
```

4. Confirm `/api/health` reports database connectivity in preview.
5. Provision or verify exact institutional identity mappings as documented in
   [Institutional OIDC](./OIDC_IDENTITY.md).
6. Rotate `AUTH_SECRET`/`NEXTAUTH_SECRET` at the coordinated identity cutover so
   sessions issued before authentication-method binding cannot survive.
7. Deploy application code.
8. Run smoke tests.

Do not use `npm run db:push` for production. It is a local development escape
hatch only; reviewed migrations are the production release path.

### Smoke Test

After deployment:

```bash
curl -fsS "$NEXT_PUBLIC_PROD_API_ENDPOINT/api/books?limit=1"
curl -fsS "$NEXT_PUBLIC_PROD_API_ENDPOINT/api/books/genres"
curl -fsS "$NEXT_PUBLIC_PROD_API_ENDPOINT/api/health"
```

Then verify in a browser:

- Sign in.
- Open catalog.
- Open a book detail page.
- Submit a borrow request in a test environment, or inspect the path without mutating production data.
- Sign in as admin.
- Open `/admin`.
- Check users, book requests, books, automation, and exports.

## Option 2: Docker

The repository includes a multi-stage Dockerfile and Compose stack.

### Build Image

The browser-visible `NEXT_PUBLIC_*` values are compiled into the Next.js
client bundle. Pass the real public values as build arguments; never pass
secrets as Docker build arguments.

```bash
docker build \
  --build-arg NEXT_PUBLIC_API_ENDPOINT=https://library.example.edu \
  --build-arg NEXT_PUBLIC_PROD_API_ENDPOINT=https://library.example.edu \
  --build-arg NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT=https://ik.imagekit.io/example \
  -t mundia-library:local .
```

### Run Full Local Stack

```bash
docker compose up --build
```

Services:

| Service   | Purpose                                           |
| --------- | ------------------------------------------------- |
| `db`      | PostgreSQL 18.                                    |
| `migrate` | Applies Drizzle schema.                           |
| `app`     | Production Next.js standalone server.             |
| `seed`    | Optional seeded data, behind the `tools` profile. |
| `adminer` | Browser database admin tool.                      |

Run seed in Compose:

```bash
docker compose --profile tools run --rm seed
```

### Production Docker Notes

- Provide secrets through the platform secret manager, not image layers.
- The runtime image sets `APP_ENV=production` and runs as an unprivileged user.
- The web runtime is a digest-pinned distroless Node.js 24 image: it contains
  neither a package manager nor a shell. Build tooling remains confined to the
  discarded builder stages.
- The circulation runtime is a digest-pinned Java 25 Alpine image with patched
  OS libraries, no usable runtime shell or package manager, and a dedicated
  unprivileged UID. Both runtime images are scanned in CI; missing production
  configuration is a startup failure.
- Use a managed PostgreSQL service for real production.
- Put the app behind HTTPS.
- Set `NEXTAUTH_URL` to the public HTTPS URL.
- Set `AUTH_TRUST_HOST=true` behind a reverse proxy.
- Register the exact HTTPS Auth.js callback URL:
  `/api/auth/callback/institutional-oidc`.
- Set `ENABLE_LOCAL_CREDENTIALS=false`; staging and production fail startup if
  it is enabled or if institutional OIDC settings are incomplete.
- Run migrations as a separate release step before the app rolls forward.

### Published GHCR Images

After all CI gates pass on `main`, GitHub Actions publishes these OCI images:

| Component | Image |
| --- | --- |
| Legacy Next.js migration shell | `ghcr.io/anouarmohamed/mundia-library` |
| Kotlin Web BFF | `ghcr.io/anouarmohamed/mundia-web-bff` |
| Catalog Service | `ghcr.io/anouarmohamed/mundia-catalog-service` |
| Circulation Service | `ghcr.io/anouarmohamed/mundia-circulation-service` |
| Membership Service | `ghcr.io/anouarmohamed/mundia-membership-service` |
| Notification Service | `ghcr.io/anouarmohamed/mundia-notification-service` |
| Digital Content Service | `ghcr.io/anouarmohamed/mundia-digital-content-service` |

Every build publishes `linux/amd64` and `linux/arm64` manifests, BuildKit
provenance, and an SPDX SBOM. Main builds receive `main` and
`sha-<12-character-commit>` tags. A strict `vMAJOR.MINOR.PATCH` Git tag also
publishes the full version, major/minor, major, and `latest` aliases.

Tags are discovery conveniences, not deployment identities. Each matrix build
uploads a `container-reference-*` artifact containing the exact repository and
`sha256` digest. Helm and Argo CD values must use that digest:

```yaml
image:
  repository: ghcr.io/anouarmohamed/mundia-circulation-service
  digest: sha256:REPLACE_WITH_VERIFIED_DIGEST
```

The web image compiles browser-visible URLs into its client bundle. Configure
the repository variables `NEXT_PUBLIC_API_ENDPOINT`,
`NEXT_PUBLIC_PROD_API_ENDPOINT`, and optionally
`NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT` before an AWS release. Until overridden,
the first two use the currently documented Vercel production URL. None of
these values may contain secrets.

GHCR package visibility is controlled in GitHub package settings. If images
remain private, create a read-only GHCR credential in the target secret manager
and expose it to Kubernetes as an `imagePullSecret`; do not reuse the workflow's
repository-scoped publishing token. EKS deployments should promote the same
verified digest between environments rather than rebuilding it.

## Option 3: Standalone Package

Next.js standalone output is enabled, so a release package can contain:

- `.next/standalone`
- `.next/static`
- `public`
- a run instruction file

Build:

```bash
npm run build
```

Run from the standalone output:

```bash
cd .next/standalone
NODE_ENV=production PORT=3000 node server.js
```

Release artifacts should not include:

- `.env`
- `.env.*`
- `.vercel`
- `*.pem`
- local database dumps
- build logs containing secrets

Verify an archive before publishing:

```bash
tar -tzf release/mundia-library-v0.2.1-standalone.tar.gz | rg '(^|/)\\.env($|\\.)|\\.pem$|\\.vercel'
```

The command should print nothing.

## Deployment Order

Use this order for production releases:

1. Merge reviewed code.
2. Run `npm run ci:quality`.
3. Confirm environment variables.
4. Backup database or confirm provider recovery point.
5. Apply database schema changes.
6. Deploy application.
7. Run smoke tests.
8. Run API benchmark against target environment if this release touches API, database, cache, or performance-sensitive pages.
9. Tag release.
10. Publish release notes and artifacts.
11. Monitor logs and user-facing flows.

## Rollback

Rollback depends on what changed.

### Code-only rollback

Redeploy the previous Vercel deployment or previous container image.

### Database-compatible rollback

If the new code was backward compatible with the old schema, redeploy previous code.

### Database-incompatible rollback

Do not rollback blindly. Decide one of:

- Roll forward with a fix.
- Restore from backup.
- Apply a reviewed down migration if one exists and data loss is acceptable.

For production, prefer additive schema changes and two-step releases:

1. Add new nullable columns or tables.
2. Deploy code that writes both old and new paths.
3. Backfill.
4. Deploy code that reads the new path.
5. Remove old path later.

## Health Checks

Basic read checks:

```bash
curl -fsS "$BASE_URL/api/health"
curl -fsS "$BASE_URL/api/books?limit=1"
curl -fsS "$BASE_URL/api/books/genres"
curl -fsS "$BASE_URL/api/books/recommendations?limit=3"
```

`/api/health` intentionally returns only safe booleans and optional commit
metadata. It must never expose connection strings, provider internals, tokens,
or raw exception messages.

Authenticated and admin checks require browser/session validation.

## Production Monitoring Expectations

At minimum, monitor:

- HTTP 5xx rate.
- Auth errors and redirect loops.
- Database connection failures.
- Slow `/api/books` and `/api/borrow-records` responses.
- Admin action failures.
- Email provider failures.
- QStash workflow failures.
- Redis/rate-limit failures.
- `/api/health` database status.
- Vercel or container memory and cold-start behavior.

## Deployment Risks To Watch

- `DATABASE_URL` pointing at the wrong database.
- `NEXTAUTH_URL` mismatch causing auth callback or cookie problems.
- Workflow automation enabled before email sender verification.
- Missing ImageKit keys breaking server-mediated book-cover upload. Public
  identity upload is intentionally disabled in production.
- Missing Redis credentials causing cache/rate-limit paths to fail in production.
- Schema changes applied after application code starts using the new shape.
