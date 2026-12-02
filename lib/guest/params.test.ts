import { describe, expect, it } from "vitest";
import {
  escapeLike,
  guestCover,
  guestPageHref,
  parseGuestParams,
} from "./params";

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
  });
  it("keeps user search terms as literal SQL text and encoded navigation", () => {
    expect(escapeLike("50%_\\")).toBe("50\\%\\_\\\\");
    expect(
      guestPageHref({ search: "a&kind=evil", kind: "resources", page: 1 }, 2),
    ).toBe("/guest?kind=resources&search=a%26kind%3Devil&page=2");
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
