import { describe, expect, it } from "vitest";

import {
  createEmailVerificationLink,
  createEmailVerificationToken,
  hashEmailVerificationToken,
  isAllowedStudentEmail,
  isEmailVerificationToken,
} from "@/lib/security/student-registration";

describe("student email registration security helpers", () => {
  it("matches only exact, case-insensitive allowlisted domains", () => {
    const domains = ["mundiapolis.ma"];

    expect(isAllowedStudentEmail("Student@Mundiapolis.ma", domains)).toBe(
      true,
    );
    expect(isAllowedStudentEmail("student@sub.mundiapolis.ma", domains)).toBe(
      false,
    );
    expect(isAllowedStudentEmail("student@mundiapolis.ma.attacker.test", domains)).toBe(
      false,
    );
    expect(isAllowedStudentEmail("student@example.test", domains)).toBe(false);
  });

  it("creates high-entropy URL-safe tokens and stores only their digest", () => {
    const { token, tokenHash } = createEmailVerificationToken();

    expect(isEmailVerificationToken(token)).toBe(true);
    expect(tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(tokenHash).not.toBe(token);
    expect(hashEmailVerificationToken(token)).toBe(tokenHash);
  });

  it("places the bearer token in a fragment, not the request URL", () => {
    const { token } = createEmailVerificationToken();
    const link = new URL(
      createEmailVerificationLink("https://library.example.test", token),
    );

    expect(link.origin).toBe("https://library.example.test");
    expect(link.pathname).toBe("/verify-email");
    expect(link.search).toBe("");
    expect(link.hash).toBe(`#${token}`);
  });

  it("rejects unsafe application origins", () => {
    const { token } = createEmailVerificationToken();

    expect(() =>
      createEmailVerificationLink(
        "https://user:password@library.example.test",
        token,
      ),
    ).toThrow(/safe verification origin/);
    expect(() =>
      createEmailVerificationLink("https://library.example.test/?track=1", token),
    ).toThrow(/safe verification origin/);
  });
});
