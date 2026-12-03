import { describe, expect, it } from "vitest";
import { officialSourceArtwork } from "./source-artwork";

describe("official source artwork", () => {
  it("uses the source's own artwork for verified documentation hosts", () => {
    expect(
      officialSourceArtwork(
        "OWASP Cheat Sheet Series",
        "https://cheatsheetseries.owasp.org/cheatsheets/Access_Control_Cheat_Sheet.html",
      )?.image,
    ).toBe("/images/learning-sources/owasp.webp");
  });

  it("does not attach a trusted brand to a different host", () => {
    expect(
      officialSourceArtwork(
        "OWASP Cheat Sheet Series",
        "https://cheatsheetseries.owasp.org.evil.test/a",
      ),
    ).toBeNull();
    expect(
      officialSourceArtwork("Unknown", "https://kubernetes.io/docs/"),
    ).toBeNull();
  });
});
