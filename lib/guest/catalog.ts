import { and, asc, eq, gt, ilike, or, sql } from "drizzle-orm";
import { db } from "@/database/drizzle";
import { books, learningResources } from "@/database/schema";
import config from "@/lib/config";
import {
  escapeLike,
  guestCursor,
  GUEST_PAGE_SIZE,
  isGuestId,
  parseGuestParams,
  type GuestParams,
} from "./params";

// Deliberate public projections. Never spread a table record into a public DTO.
const bookFields = {
  id: books.id,
  title: books.title,
  author: books.author,
  category: books.genre,
  rating: books.rating,
  description: sql<string>`left(${books.description}, 400)`,
  coverUrl: books.coverUrl,
  available: sql<boolean>`${books.availableCopies} > 0`,
};
const resourceFields = {
  id: learningResources.id,
  title: learningResources.title,
  author: learningResources.author,
  category: learningResources.category,
  description: sql<string>`left(${learningResources.description}, 400)`,
  license: learningResources.licenseExpression,
  source: learningResources.sourceName,
  sourceUrl: learningResources.sourceUrl,
  coverUrl: learningResources.coverUrl,
  coverAlt: learningResources.coverAlt,
};

type AllGuestRow = {
  kind: "book" | "resource";
  source_kind: "books" | "resources";
  id: string;
  title: string;
  author: string | null;
  category: string;
  description: string | null;
  coverUrl: string | null;
  available: boolean;
  rating: number | null;
  license: string | null;
  source: string | null;
  sourceUrl: string | null;
  coverAlt: string | null;
};

async function listAllGuestCatalog(params: GuestParams) {
  const pattern = `%${escapeLike(params.search)}%`;
  const bookCategory = params.category
    ? sql`and b.genre = ${params.category}`
    : sql``;
  const resourceCategory = params.category
    ? sql`and r.category = ${params.category}`
    : sql``;
  const bookAvailable = params.available
    ? sql`and b.available_copies > 0`
    : sql``;
  const resourceAvailable = params.available ? sql`and false` : sql``;
  const bookSearch = params.search
    ? sql`and (b.title ilike ${pattern} or b.author ilike ${pattern} or b.genre ilike ${pattern} or b.isbn ilike ${pattern} or b.publisher ilike ${pattern})`
    : sql``;
  const resourceSearch = params.search
    ? sql`and (r.title ilike ${pattern} or r.author ilike ${pattern} or r.category ilike ${pattern} or r.description ilike ${pattern})`
    : sql``;
  const cursor = params.cursor;
  const bookCursor = cursor
    ? sql`and (b.title, b.id, 'books'::text) > (${cursor.title}, ${cursor.id}::uuid, ${cursor.kind})`
    : sql``;
  const resourceCursor = cursor
    ? sql`and (r.title, r.id, 'resources'::text) > (${cursor.title}, ${cursor.id}::uuid, ${cursor.kind})`
    : sql``;
  const [result, bookCategories, resourceCategories] = await Promise.all([
    db.execute(sql`
      select * from (
        select 'book'::text as kind, 'books'::text as source_kind, b.id, b.title,
          b.author, b.genre as category, left(b.description, 400) as description,
          b.cover_url as "coverUrl", (b.available_copies > 0) as available,
          b.rating, null::text as license, null::text as source,
          null::text as "sourceUrl", null::text as "coverAlt"
        from books b
        where b.is_active = true ${bookCategory} ${bookAvailable} ${bookSearch} ${bookCursor}
        union all
        select 'resource'::text as kind, 'resources'::text as source_kind, r.id, r.title,
          r.author, r.category, left(r.description, 400) as description,
          r.cover_url as "coverUrl", false as available, null::numeric as rating,
          r.license_expression as license, r.source_name as source,
          r.source_url as "sourceUrl", r.cover_alt as "coverAlt"
        from learning_resources r
        where r.verification_status = 'VERIFIED' ${resourceCategory} ${resourceAvailable} ${resourceSearch} ${resourceCursor}
      ) as guest_catalog
      order by title, id, source_kind
      limit ${GUEST_PAGE_SIZE + 1}
    `),
    db
      .selectDistinct({ category: books.genre })
      .from(books)
      .where(eq(books.isActive, true)),
    db
      .selectDistinct({ category: learningResources.category })
      .from(learningResources)
      .where(eq(learningResources.verificationStatus, "VERIFIED")),
  ]);
  const rows = result.rows as AllGuestRow[];
  const page = rows.slice(0, GUEST_PAGE_SIZE);
  const last = page.at(-1);
  const items = page.map(({ source_kind: _sourceKind, ...item }) => item);
  return {
    items,
    categories: [
      ...new Set(
        [...bookCategories, ...resourceCategories].map(
          ({ category }) => category,
        ),
      ),
    ].sort((a, b) => a.localeCompare(b)),
    hasMore: rows.length > GUEST_PAGE_SIZE,
    nextCursor:
      rows.length > GUEST_PAGE_SIZE && last
        ? guestCursor(last.source_kind, last.title, last.id)
        : null,
  };
}

export async function listGuestCatalog(input: GuestParams) {
  if (!config.env.guestAccessEnabled) {
    return { items: [], categories: [], hasMore: false, nextCursor: null };
  }
  // Bound again at the data boundary, including callers other than the page.
  const params = parseGuestParams({
    ...input,
    available: input.available ? "true" : undefined,
    cursor: input.cursor
      ? guestCursor(input.cursor.kind, input.cursor.title, input.cursor.id)
      : undefined,
    page: String(input.page),
  });
  if (params.kind === "all") return listAllGuestCatalog(params);
  const pattern = `%${escapeLike(params.search)}%`;
  const offset = (params.page - 1) * GUEST_PAGE_SIZE;
  const cursor = params.cursor?.kind === params.kind ? params.cursor : null;
  const [rows, categories] =
    params.kind === "resources"
      ? await Promise.all([
          db
            .select(resourceFields)
            .from(learningResources)
            .where(
              and(
                eq(learningResources.verificationStatus, "VERIFIED"),
                params.category
                  ? eq(learningResources.category, params.category)
                  : undefined,
                cursor
                  ? or(
                      gt(learningResources.title, cursor.title),
                      and(
                        eq(learningResources.title, cursor.title),
                        gt(learningResources.id, cursor.id),
                      ),
                    )
                  : undefined,
                params.search
                  ? or(
                      ilike(learningResources.title, pattern),
                      ilike(learningResources.author, pattern),
                      ilike(learningResources.category, pattern),
                      ilike(learningResources.description, pattern),
                    )
                  : undefined,
              ),
            )
            .orderBy(asc(learningResources.title), asc(learningResources.id))
            .limit(GUEST_PAGE_SIZE + 1)
            .offset(cursor ? 0 : offset),
          db
            .selectDistinct({ category: learningResources.category })
            .from(learningResources)
            .where(eq(learningResources.verificationStatus, "VERIFIED"))
            .orderBy(asc(learningResources.category)),
        ])
      : await Promise.all([
          db
            .select(bookFields)
            .from(books)
            .where(
              and(
                eq(books.isActive, true),
                params.category ? eq(books.genre, params.category) : undefined,
                params.available ? gt(books.availableCopies, 0) : undefined,
                cursor
                  ? or(
                      gt(books.title, cursor.title),
                      and(
                        eq(books.title, cursor.title),
                        gt(books.id, cursor.id),
                      ),
                    )
                  : undefined,
                params.search
                  ? or(
                      ilike(books.title, pattern),
                      ilike(books.author, pattern),
                      ilike(books.genre, pattern),
                      ilike(books.isbn, pattern),
                      ilike(books.publisher, pattern),
                    )
                  : undefined,
              ),
            )
            .orderBy(asc(books.title), asc(books.id))
            .limit(GUEST_PAGE_SIZE + 1)
            .offset(cursor ? 0 : offset),
          db
            .selectDistinct({ category: books.genre })
            .from(books)
            .where(eq(books.isActive, true))
            .orderBy(asc(books.genre)),
        ]);
  const items = rows
    .slice(0, GUEST_PAGE_SIZE)
    .map((row) =>
      "kind" in row
        ? row
        : { ...row, kind: params.kind === "resources" ? "resource" : "book" },
    );
  const last = items.at(-1);
  return {
    items,
    categories: categories.map((item) => item.category),
    hasMore: rows.length > GUEST_PAGE_SIZE,
    nextCursor:
      rows.length > GUEST_PAGE_SIZE && last
        ? guestCursor(params.kind, last.title, last.id)
        : null,
  };
}

export async function getGuestBook(id: string) {
  if (!config.env.guestAccessEnabled) return null;
  if (!isGuestId(id)) return null;
  const [book] = await db
    .select({
      ...bookFields,
      description: sql<string>`left(${books.description}, 12000)`,
      summary: sql<string>`left(${books.summary}, 12000)`,
      isbn: books.isbn,
      publisher: books.publisher,
      publicationYear: books.publicationYear,
      language: books.language,
      pageCount: books.pageCount,
    })
    .from(books)
    .where(and(eq(books.id, id), eq(books.isActive, true)))
    .limit(1);
  return book ?? null;
}

export async function getGuestResource(id: string) {
  if (!config.env.guestAccessEnabled) return null;
  if (!isGuestId(id)) return null;
  const [resource] = await db
    .select({
      ...resourceFields,
      description: sql<string>`left(${learningResources.description}, 12000)`,
      language: learningResources.language,
      licenseUrl: learningResources.licenseUrl,
      sourceUrl: learningResources.sourceUrl,
      downloadUrl: learningResources.downloadUrl,
      readUrl: learningResources.readUrl,
    })
    .from(learningResources)
    .where(
      and(
        eq(learningResources.id, id),
        eq(learningResources.verificationStatus, "VERIFIED"),
      ),
    )
    .limit(1);
  return resource ?? null;
}
