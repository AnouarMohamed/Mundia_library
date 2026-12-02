import { describe, expect, it } from "vitest";
import { signUpSchema } from "./validations";

const validSignup = {
  fullName: "Test Student",
  email: "student@example.com",
  password: "a-secure-password",
  universityId: "12345678",
  universityCard: "https://example.com/card.webp",
};

describe("signUpSchema with Zod 4", () => {
  it("coerces a valid university ID to a number", () => {
    const result = signUpSchema.parse(validSignup);
    expect(result.universityId).toBe(12345678);
  });

  it("keeps the required university ID error for an empty form field", () => {
    const result = signUpSchema.safeParse({ ...validSignup, universityId: "" });
    expect(result.success).toBe(false);
    const firstIssue = result.success ? null : result.error.issues[0];
    expect(firstIssue?.message).toBe("University ID is required");
  });
});
