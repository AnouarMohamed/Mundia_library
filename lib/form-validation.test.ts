import { describe, expect, it } from "vitest";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  signInSchema,
  studentRegistrationDetailsSchema,
} from "./validations";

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
  it("preserves post-verification registration transforms", async () => {
    const result = await zodResolver(studentRegistrationDetailsSchema)(
      {
        password: "longpassword",
        fullName: "Test Student",
        universityId: "12345678",
      },
      undefined,
      options,
    );
    expect(result.errors).toEqual({});
    expect(result.values).toHaveProperty("universityId", 12345678);
  });
});
