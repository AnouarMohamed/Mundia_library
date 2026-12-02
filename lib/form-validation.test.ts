import { describe, expect, it } from "vitest";
import { zodResolver } from "@hookform/resolvers/zod";
import { signInSchema, signUpSchema } from "./validations";

const options = { fields: {}, shouldUseNativeValidation: false };

describe("Zod 4 form integration", () => {
  it("returns field errors instead of throwing during invalid sign-in", async () => {
    const result = await zodResolver(signInSchema)(
      { email: "invalid", password: "" },
      undefined,
      options,
    );
    expect(result.errors).toHaveProperty("email.message");
    expect(result.errors).toHaveProperty("password.message");
  });
  it("preserves registration transforms", async () => {
    const result = await zodResolver(signUpSchema)(
      {
        email: "student@example.com",
        password: "longpassword",
        fullName: "Test Student",
        universityId: "12345678",
        universityCard: "card.jpg",
      },
      undefined,
      options,
    );
    expect(result.errors).toEqual({});
    expect(result.values).toHaveProperty("universityId", 12345678);
  });
});
