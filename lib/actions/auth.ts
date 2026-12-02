/**
 * Authentication Server Actions
 *
 * This module provides server-side logic for student authentication.
 * It integrates with NextAuth for session management and rate limits sign-in.
 *
 * Key Features:
 * - Credentials-based sign in.
 * - Credentials and institutional OIDC sign-in.
 * - Safe guest return paths.
 */

"use server";

import { signIn } from "@/auth";
import ratelimit from "@/lib/ratelimit";
import { redirect } from "next/navigation";
import config from "@/lib/config";
import { getClientIp } from "@/lib/security/api-request";
import { logError, logInfo } from "@/lib/security/logger";
import { signInSchema } from "@/lib/validations";
import { safeGuestReturnPath } from "@/lib/guest/return-path";

/**
 * Authenticates a user using email and password credentials.
 *
 * This action handles the standard sign-in flow, including rate limiting
 * based on the requester's IP address.
 *
 * @param params - Object containing user email and password.
 * @returns A promise resolving to a success flag and an optional error message.
 */
export const signInWithCredentials = async (
  params: Pick<AuthCredentials, "email" | "password">,
) => {
  if (!config.env.localCredentialsEnabled) {
    logInfo("auth.local_credentials_disabled");
    return {
      success: false,
      error:
        "Password sign-in is available only in local development and tests.",
    };
  }

  const parsedCredentials = signInSchema.safeParse(params);
  if (!parsedCredentials.success) {
    return { success: false, error: "Invalid email or password." };
  }

  const { email, password } = parsedCredentials.data;
  const normalizedEmail = email.toLowerCase();

  // Identify client IP for rate limiting using central security utility
  const ip = await getClientIp();
  const { success } = await ratelimit.limit(ip);

  if (!success) return redirect("/too-fast");

  try {
    const result = await signIn("credentials", {
      email: normalizedEmail,
      password,
      redirect: false,
    });

    if (result?.error) {
      return { success: false, error: result.error };
    }

    return { success: true };
  } catch (error) {
    logError("auth.signin_failed", error, { email: normalizedEmail });
    return {
      success: false,
      error:
        "Sign in failed. Confirm your account is approved and your credentials are correct.",
    };
  }
};

/**
 * Starts the institutional OIDC authorization-code flow. The destination is a
 * fixed local path; untrusted callback URLs are never accepted by this action.
 */
export const signInWithInstitutionalOidc = async (formData: FormData) => {
  if (!config.env.oidc.enabled) {
    logError(
      "auth.institutional_oidc_unavailable",
      new Error("Institutional OIDC is not configured"),
    );
    return;
  }

  await signIn("institutional-oidc", {
    redirectTo: safeGuestReturnPath(formData.get("callbackUrl")),
  });
};
