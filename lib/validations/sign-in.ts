import * as z from "zod/mini";

/** Shared server/client policy, isolated from registration and catalog schemas. */
export const signInSchema = z.object({
  email: z.email().check(z.maxLength(254)),
  password: z.string().check(z.minLength(1), z.maxLength(128)),
});
