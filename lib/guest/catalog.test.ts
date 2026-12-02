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
const input = { kind: "books" as const, search: "", page: 1 };
const lastSql = () => query.mock.calls.at(-1)?.[0].text as string;
const lastParams = () => query.mock.calls.at(-1)?.[1] as unknown[];
const expectPublicOnly = () => {
  expect(lastSql()).not.toMatch(
    /updated_by|created_at|borrow_records|book_reviews|users|download_url|read_url|source_url|object_key|rights_evidence|reviewed_by|total_copies/,
  );
};

describe("public catalogue data boundary", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    settings.guestAccessEnabled = true;
    query.mockResolvedValue({ rows: [] });
  });

  it("lists active books with a bounded public projection and no count scan", async () => {
    await listGuestCatalog({
      ...input,
      search: "x%' OR true --",
      page: 100000,
    });
    expectPublicOnly();
    expect(lastSql()).toContain('"is_active" =');
    expect(lastSql()).not.toContain("OR true");
    expect(lastSql()).not.toContain("count(");
    expect(lastParams()).toEqual([
      true,
      "%x\\%' OR true --%",
      "%x\\%' OR true --%",
      13,
      1188,
    ]);
  });

  it("uses verified-only projections for open learning", async () => {
    await listGuestCatalog({ ...input, kind: "resources" });
    expectPublicOnly();
    expect(lastSql()).toContain('"verification_status" =');
    expect(lastParams()).toContain("VERIFIED");
  });

  it("applies publication predicates to direct lookups too", async () => {
    expect(await getGuestBook(id)).toBeNull();
    expectPublicOnly();
    expect(lastParams()).toEqual([id, true, 1]);
    expect(await getGuestResource(id)).toBeNull();
    expectPublicOnly();
    expect(lastParams()).toEqual([id, "VERIFIED", 1]);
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
      hasMore: false,
    });
    expect(await getGuestBook(id)).toBeNull();
    expect(await getGuestResource(id)).toBeNull();
    expect(query).not.toHaveBeenCalled();
  });
});
