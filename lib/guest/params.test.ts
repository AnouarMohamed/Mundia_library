import { describe, expect, it } from "vitest";
import {
  escapeLike,
  guestCover,
  guestCursor,
  guestCursorHref,
  guestExternalHref,
  guestPageHref,
  parseGuestParams,
} from "./params";
import { safeGuestReturnPath } from "./return-path";

describe("guest query boundaries", () => {
  it.each(["Infinity", "NaN", "-1", "1.5", "0", "1e30"])(
    "rejects unsafe page %s",
    (page) => {
      expect(parseGuestParams({ page }).page).toBe(1);
    },
  );
  it("caps integer offsets and text and rejects repeated params", () => {
    expect(
      parseGuestParams({ page: "9999", search: "a".repeat(1000) }),
    ).toMatchObject({ page: 100, search: "a".repeat(100) });
    expect(
      parseGuestParams({ search: ["one", "two"], kind: ["resources"] }),
    ).toMatchObject({ search: "", kind: "books" });
    expect(parseGuestParams({}).kind).toBe("all");
  });
  it("keeps user search terms as literal SQL text and encoded navigation", () => {
    expect(escapeLike("50%_\\")).toBe("50\\%\\_\\\\");
    expect(
      guestPageHref(
        { ...parseGuestParams({}), search: "a&kind=evil", kind: "resources" },
        2,
      ),
    ).toBe("/guest?kind=resources&search=a%26kind%3Devil&page=2");
  });
  it("validates cursors and encodes filters into continuation links", () => {
    const id = "10000000-0000-4000-8000-000000000001";
    const cursor = guestCursor("books", "Book title", id);
    expect(parseGuestParams({ cursor })).toMatchObject({
      cursor: { kind: "books", title: "Book title", id },
    });
    expect(parseGuestParams({ cursor: "not-a-cursor" }).cursor).toBeNull();
    expect(
      guestCursorHref(
        { search: "math & science", page: 1, category: "Math", available: true, cursor: null, kind: "books" },
        cursor,
      ),
    ).toBe(`/guest?search=math+%26+science&category=Math&available=true&cursor=${cursor}`);
  });
  it("keeps unified catalogue filters when paging across both data sources", () => {
    const id = "10000000-0000-4000-8000-000000000001";
    const cursor = guestCursor("resources", "Open book", id);
    expect(guestCursorHref({ search: "math", page: 1, category: "Science", available: false, cursor: null, kind: "all" }, cursor))
      .toBe(`/guest?kind=all&search=math&category=Science&cursor=${cursor}`);
  });
  it.each([
    "https://trusted.example/resource",
    "https://user:secret@trusted.example/file",
    "javascript" + ":alert(1)",
    "http://trusted.example/file",
  ])("allows only safe public source links, rejecting %s", (value) => {
    expect(guestExternalHref(value)).toBe(
      value.startsWith("https://trusted.example/") ? value : null,
    );
  });
  it("allows only approved local reading and member return paths", () => {
    const detail = "/guest/books/10000000-0000-4000-8000-000000000001";
    expect(safeGuestReturnPath(detail)).toBe(detail);
    expect(safeGuestReturnPath("/my-library")).toBe("/my-library");
    expect(safeGuestReturnPath("/courses/10000000-0000-4000-8000-000000000001")).toBe("/courses/10000000-0000-4000-8000-000000000001");
    expect(safeGuestReturnPath("https://evil.example/")).toBe("/");
    expect(safeGuestReturnPath("/admin")).toBe("/");
  });
  it.each([
    "javascript" + ":alert(1)",
    "//evil.example/image",
    "/api/admin/users/secret",
    "/images/../secret",
    "https://evil.example/image",
    "https://user:password@ik.imagekit.io/img",
  ])("rejects unsafe cover %s", (value) => {
    expect(guestCover(value)).toBe("");
  });
  it("accepts approved public covers", () => {
    expect(guestCover("/images/books/cover.jpg")).toBe(
      "/images/books/cover.jpg",
    );
    expect(guestCover("https://ik.imagekit.io/library/cover.jpg")).toBe(
      "https://ik.imagekit.io/library/cover.jpg",
    );
  });
});
