import { and, asc, eq, ilike, or, sql } from "drizzle-orm";
import { db } from "@/database/drizzle";
import { books, learningResources } from "@/database/schema";
import config from "@/lib/config";
import {
  escapeLike,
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
};

export async function listGuestCatalog(input: GuestParams) {
  if (!config.env.guestAccessEnabled) return { items: [], hasMore: false };
  // Bound again at the data boundary, including callers other than the page.
  const params = parseGuestParams({ ...input, page: String(input.page) });
  const pattern = `%${escapeLike(params.search)}%`;
  const offset = (params.page - 1) * GUEST_PAGE_SIZE;
  const rows =
    params.kind === "resources"
      ? await db
          .select(resourceFields)
          .from(learningResources)
          .where(
            and(
              eq(learningResources.verificationStatus, "VERIFIED"),
              params.search
                ? or(
                    ilike(learningResources.title, pattern),
                    ilike(learningResources.author, pattern),
                  )
                : undefined,
            ),
          )
          .orderBy(asc(learningResources.title), asc(learningResources.id))
          .limit(GUEST_PAGE_SIZE + 1)
          .offset(offset)
      : await db
          .select(bookFields)
          .from(books)
          .where(
            and(
              eq(books.isActive, true),
              params.search
                ? or(ilike(books.title, pattern), ilike(books.author, pattern))
                : undefined,
            ),
          )
          .orderBy(asc(books.title), asc(books.id))
          .limit(GUEST_PAGE_SIZE + 1)
          .offset(offset);
  return {
    items: rows.slice(0, GUEST_PAGE_SIZE),
    hasMore: rows.length > GUEST_PAGE_SIZE,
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
