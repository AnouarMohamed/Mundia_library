"use server";

import { cookies } from "next/headers";

import config from "@/lib/config";
import { getClientIp } from "@/lib/security/api-request";
import {
  completeStudentRegistration,
  requestStudentEmailVerification,
  verifyStudentEmailToken,
} from "@/lib/services/student-registration";

const STUDENT_SIGNUP_COOKIE = "student_signup_session";
const SIGNUP_SESSION_SECONDS = 30 * 60;

const signupCookieOptions = () => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: new URL(config.env.applicationUrl).protocol === "https:",
  path: "/sign-up",
  maxAge: SIGNUP_SESSION_SECONDS,
});

export async function requestStudentVerification(email: string) {
  return requestStudentEmailVerification(email, await getClientIp());
}

export async function verifyStudentEmail(token: string) {
  const result = await verifyStudentEmailToken(token, await getClientIp());
  if (!result.success) return { success: false as const };

  const cookieStore = await cookies();
  cookieStore.set(
    STUDENT_SIGNUP_COOKIE,
    result.sessionToken,
    signupCookieOptions(),
  );
  return { success: true as const };
}

export async function finishStudentRegistration(details: unknown) {
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get(STUDENT_SIGNUP_COOKIE)?.value;
  if (!sessionToken) {
    return {
      success: false as const,
      error: "Your verified signup session has expired. Request a new email link.",
    };
  }

  const result = await completeStudentRegistration(
    details,
    sessionToken,
    await getClientIp(),
  );
  if (result.success) {
    cookieStore.set(STUDENT_SIGNUP_COOKIE, "", {
      ...signupCookieOptions(),
      maxAge: 0,
    });
  }
  return result;
}
