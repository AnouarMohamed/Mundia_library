import { beforeEach, describe, expect, it, vi } from "vitest";
import { drizzle } from "drizzle-orm/node-postgres";
import type { Pool } from "pg";

const query = vi.hoisted(() => vi.fn());
const settings = vi.hoisted(() => ({ guestAccessEnabled: true }));
vi.mock("@/database/drizzle", () => ({
  db: drizzle({ client: { query } as unknown as Pool }),
}));
vi.mock("@/lib/config", () => ({ default: { env: settings } }));

import { getGuestBook, getGuestResource, listGuestCatalog } from "./catalog";

const id = "10000000-0000-4000-8000-000000000001";
const input = { kind: "books" as const, search: "", category: "", available: false, cursor: null, page: 1 };
const catalogCall = () => query.mock.calls.find((call) => call[0].text.includes("left("))!;
const catalogSql = () => catalogCall()[0].text as string;
const catalogParams = () => catalogCall()[1] as unknown[];
const expectPublicOnly = () => {
  expect(catalogSql()).not.toMatch(
    /updated_by|created_at|borrow_records|book_reviews|users|download_url|read_url|object_key|rights_evidence|reviewed_by|total_copies/,
  );
};

describe("public catalogue data boundary", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    settings.guestAccessEnabled = true;
    query.mockResolvedValue({ rows: [] });
  });

  it("lists active books with a bounded public projection and no count scan", async () => {
    const result = await listGuestCatalog({
      ...input,
      search: "x%' OR true --",
      page: 100000,
    });
    expect(result).toMatchObject({ items: [], hasMore: false, nextCursor: null });
    expectPublicOnly();
    expect(catalogSql()).toContain('"is_active" =');
    expect(catalogSql()).not.toContain("OR true");
    expect(catalogSql()).not.toContain("count(");
    expect(catalogParams()).toEqual([
      true,
      "%x\\%' OR true --%",
      "%x\\%' OR true --%",
      "%x\\%' OR true --%",
      "%x\\%' OR true --%",
      "%x\\%' OR true --%",
      13,
      1188,
    ]);
  });

  it("uses verified-only projections for open learning", async () => {
    await listGuestCatalog({ ...input, kind: "resources" });
    expectPublicOnly();
    expect(catalogSql()).toContain('"verification_status" =');
    expect(catalogSql()).toContain('"source_url"');
    expect(catalogSql()).toContain('"cover_url"');
    expect(catalogParams()).toContain("VERIFIED");
  });

  it("searches active books and verified resources in one bounded public result", async () => {
    const result = await listGuestCatalog({ ...input, kind: "all", search: "algebra" });
    expect(result).toMatchObject({ items: [], categories: [], hasMore: false, nextCursor: null });
    const queryText = catalogSql();
    expect(queryText.toLowerCase()).toContain("union all");
    expect(queryText).toMatch(/is_active\s*=\s*true/u);
    expect(queryText).toMatch(/verification_status\s*=\s*'VERIFIED'/u);
    expect(queryText).toContain("limit");
    expect(queryText).not.toMatch(/users|borrow_records|object_key|rights_evidence|total_copies/i);
    expect(catalogParams()).toContain("%algebra%");
  });

  it("applies publication predicates to direct lookups too", async () => {
    expect(await getGuestBook(id)).toBeNull();
    expect(query.mock.calls.at(-1)?.[0].text).not.toMatch(/updated_by|borrow_records|users/u);
    expect(query.mock.calls.at(-1)?.[1]).toEqual([id, true, 1]);
    expect(await getGuestResource(id)).toBeNull();
    expect(query.mock.calls.at(-1)?.[0].text).not.toMatch(/updated_by|borrow_records|users/u);
    expect(query.mock.calls.at(-1)?.[1]).toEqual([id, "VERIFIED", 1]);
  });

  it("rejects malformed IDs without querying", async () => {
    expect(await getGuestBook("not-a-uuid")).toBeNull();
    expect(await getGuestResource("' OR 1=1")).toBeNull();
    expect(query).not.toHaveBeenCalled();
  });

  it("disables data reads even when Next renders page and layout concurrently", async () => {
    settings.guestAccessEnabled = false;
    expect(await listGuestCatalog(input)).toEqual({
      items: [],
      categories: [],
      hasMore: false,
      nextCursor: null,
    });
    expect(await getGuestBook(id)).toBeNull();
    expect(await getGuestResource(id)).toBeNull();
    expect(query).not.toHaveBeenCalled();
  });
});
