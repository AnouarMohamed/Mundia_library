import { and, eq, gt, isNotNull, isNull, lte } from "drizzle-orm";

import { db } from "@/database/drizzle";
import { studentRegistrationVerifications, users } from "@/database/schema";
import { sendEmailWithFallback } from "@/lib/services/email-service";
import config from "@/lib/config";
import { applyDistributedRateLimit } from "@/lib/ratelimit";
import { hashPassword } from "@/lib/security/password";
import {
  createEmailVerificationLink,
  createEmailVerificationToken,
  EMAIL_VERIFICATION_RESEND_COOLDOWN_MS,
  EMAIL_VERIFICATION_TTL_MS,
  hashEmailVerificationToken,
  isAllowedStudentEmail,
  isEmailVerificationToken,
} from "@/lib/security/student-registration";
import {
  studentRegistrationDetailsSchema,
  studentRegistrationEmailSchema,
} from "@/lib/validations";
import { logError, logInfo } from "@/lib/security/logger";

const GENERIC_EMAIL_RESPONSE = { success: true } as const;

const registrationEnabled = () =>
  config.env.enableVerifiedStudentSignup &&
  config.env.studentEmailDomains.length > 0 &&
  Boolean(
    config.env.brevo.apiKey ||
      config.env.resendToken,
  ) &&
  Boolean(config.env.studentRegistrationSenderEmail) &&
  config.env.localCredentialsEnabled;

const allowSignupAttempt = async (
  scope: "student-signup-ip" | "student-signup-email" | "student-verify-ip" | "student-verify-token" | "student-complete-ip" | "student-complete-session",
  identifier: string,
  limit: number,
) => {
  const result = await applyDistributedRateLimit({ scope, identifier, limit });
  return result.success;
};

const sendVerificationEmail = async (email: string, token: string) => {
  const verificationLink = createEmailVerificationLink(
    config.env.applicationUrl,
    token,
  );
  const escapedLink = verificationLink
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;");
  const delivery = await sendEmailWithFallback(
    email,
    "Verify your Mundiapolis Library email",
    `<p>Confirm that you can access your Mundiapolis student email address.</p>
     <p><a href="${escapedLink}">Verify email and continue</a></p>
     <p>This link expires in 30 minutes. Email verification does not approve your library account. A library administrator will review it after you complete registration.</p>
     <p>If you did not request a library account, you can ignore this message.</p>`,
    `Confirm that you can access your Mundiapolis student email address: ${verificationLink}

This link expires in 30 minutes. Email verification does not approve your library account. A library administrator will review it after you complete registration.

If you did not request a library account, you can ignore this message.`,
    {
      email: config.env.studentRegistrationSenderEmail,
      name: config.env.studentRegistrationSenderName,
    },
  );

  if (!delivery.success) {
    logError(
      "auth.student_verification_delivery_failed",
      new Error("No configured email provider accepted the verification message"),
    );
  }
};

export async function requestStudentEmailVerification(
  emailInput: unknown,
  clientIp: string,
) {
  if (!registrationEnabled()) {
    return {
      success: false as const,
      error: "Student registration is not available right now.",
    };
  }

  const parsedEmail = studentRegistrationEmailSchema.safeParse(emailInput);
  if (!parsedEmail.success) {
    return {
      success: false as const,
      error: parsedEmail.error.issues[0]?.message ?? "Enter a valid email address.",
    };
  }
  const email = parsedEmail.data;
  if (!isAllowedStudentEmail(email, config.env.studentEmailDomains)) {
    return {
      success: false as const,
      error: "Use your Mundiapolis student email address.",
    };
  }

  const [ipAllowed, emailAllowed] = await Promise.all([
    allowSignupAttempt("student-signup-ip", clientIp, 5),
    allowSignupAttempt("student-signup-email", email, 3),
  ]);
  if (!ipAllowed || !emailAllowed) {
    return {
      success: false as const,
      error: "Too many attempts. Wait a minute and try again.",
    };
  }

  // Keep the public response identical for existing and new accounts.
  const [existingUser] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);
  if (existingUser) return GENERIC_EMAIL_RESPONSE;

  const { token, tokenHash } = createEmailVerificationToken();
  const now = new Date();
  let shouldSend = false;

  try {
    shouldSend = await db.transaction(async (tx) => {
      await tx
        .delete(studentRegistrationVerifications)
        .where(lte(studentRegistrationVerifications.expiresAt, now));

      const [existingChallenge] = await tx
        .select()
        .from(studentRegistrationVerifications)
        .where(eq(studentRegistrationVerifications.email, email))
        .limit(1)
        .for("update");

      if (
        existingChallenge &&
        now.valueOf() - existingChallenge.lastSentAt.valueOf() <
          EMAIL_VERIFICATION_RESEND_COOLDOWN_MS
      ) {
        return false;
      }

      const expiresAt = new Date(now.valueOf() + EMAIL_VERIFICATION_TTL_MS);
      if (existingChallenge) {
        await tx
          .update(studentRegistrationVerifications)
          .set({
            tokenHash,
            sessionHash: null,
            verifiedAt: null,
            expiresAt,
            lastSentAt: now,
          })
          .where(eq(studentRegistrationVerifications.id, existingChallenge.id));
      } else {
        await tx.insert(studentRegistrationVerifications).values({
          email,
          tokenHash,
          expiresAt,
          lastSentAt: now,
        });
      }
      return true;
    });
  } catch (error) {
    logError("auth.student_registration_request_failed", error);
    return GENERIC_EMAIL_RESPONSE;
  }

  if (shouldSend) await sendVerificationEmail(email, token);
  return GENERIC_EMAIL_RESPONSE;
}

export async function verifyStudentEmailToken(
  token: string,
  clientIp: string,
) {
  if (!registrationEnabled() || !isEmailVerificationToken(token)) {
    return { success: false as const };
  }

  const tokenHash = hashEmailVerificationToken(token);
  const [ipAllowed, tokenAllowed] = await Promise.all([
    allowSignupAttempt("student-verify-ip", clientIp, 20),
    allowSignupAttempt("student-verify-token", tokenHash, 5),
  ]);
  if (!ipAllowed || !tokenAllowed) return { success: false as const };

  const session = createEmailVerificationToken();
  const now = new Date();
  try {
    const verified = await db.transaction(async (tx) => {
      const [challenge] = await tx
        .select({ id: studentRegistrationVerifications.id })
        .from(studentRegistrationVerifications)
        .where(
          and(
            eq(studentRegistrationVerifications.tokenHash, tokenHash),
            gt(studentRegistrationVerifications.expiresAt, now),
            isNull(studentRegistrationVerifications.sessionHash),
            isNull(studentRegistrationVerifications.verifiedAt),
          ),
        )
        .limit(1)
        .for("update");
      if (!challenge) return false;

      await tx
        .update(studentRegistrationVerifications)
        .set({
          tokenHash: null,
          sessionHash: session.tokenHash,
          verifiedAt: now,
          expiresAt: new Date(now.valueOf() + EMAIL_VERIFICATION_TTL_MS),
        })
        .where(eq(studentRegistrationVerifications.id, challenge.id));
      return true;
    });

    return verified
      ? { success: true as const, sessionToken: session.token }
      : { success: false as const };
  } catch (error) {
    logError("auth.student_email_verification_failed", error);
    return { success: false as const };
  }
}

export async function hasActiveVerifiedSignupSession(sessionToken: string) {
  if (!isEmailVerificationToken(sessionToken)) return false;

  const now = new Date();
  const [session] = await db
    .select({ id: studentRegistrationVerifications.id })
    .from(studentRegistrationVerifications)
    .where(
      and(
        eq(
          studentRegistrationVerifications.sessionHash,
          hashEmailVerificationToken(sessionToken),
        ),
        isNull(studentRegistrationVerifications.tokenHash),
        gt(studentRegistrationVerifications.expiresAt, now),
        isNotNull(studentRegistrationVerifications.verifiedAt),
      ),
    )
    .limit(1);
  return Boolean(session);
}

export async function completeStudentRegistration(
  detailsInput: unknown,
  sessionToken: string,
  clientIp: string,
) {
  if (!registrationEnabled() || !isEmailVerificationToken(sessionToken)) {
    return {
      success: false as const,
      error: "Your verified signup session has expired. Request a new email link.",
    };
  }

  const details = studentRegistrationDetailsSchema.safeParse(detailsInput);
  if (!details.success) {
    const issue = details.error.issues[0];
    return {
      success: false as const,
      error: issue?.message ?? "Check your registration details.",
      field: issue?.path[0]?.toString(),
    };
  }

  const sessionHash = hashEmailVerificationToken(sessionToken);
  const [ipAllowed, sessionAllowed] = await Promise.all([
    allowSignupAttempt("student-complete-ip", clientIp, 5),
    allowSignupAttempt("student-complete-session", sessionHash, 5),
  ]);
  if (!ipAllowed || !sessionAllowed) {
    return {
      success: false as const,
      error: "Too many attempts. Wait a minute and try again.",
    };
  }

  if (!(await hasActiveVerifiedSignupSession(sessionToken))) {
    return {
      success: false as const,
      error: "Your verified signup session has expired. Request a new email link.",
    };
  }

  const passwordHash = await hashPassword(details.data.password);
  const now = new Date();
  try {
    const result = await db.transaction(async (tx) => {
      const [challenge] = await tx
        .select()
        .from(studentRegistrationVerifications)
        .where(
          and(
            eq(studentRegistrationVerifications.sessionHash, sessionHash),
            isNull(studentRegistrationVerifications.tokenHash),
            gt(studentRegistrationVerifications.expiresAt, now),
          ),
        )
        .limit(1)
        .for("update");
      if (!challenge?.verifiedAt) return { success: false as const, error: "Your verified signup session has expired. Request a new email link." };

      const [existingUser] = await tx
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, challenge.email))
        .limit(1);
      if (existingUser) {
        return { success: false as const, error: "An account for this email already exists. Sign in or contact the library." };
      }

      const [existingUniversityId] = await tx
        .select({ id: users.id })
        .from(users)
        .where(eq(users.universityId, details.data.universityId))
        .limit(1);
      if (existingUniversityId) {
        return { success: false as const, error: "This University ID is already registered. Contact the library if it belongs to you.", field: "universityId" };
      }

      await tx.insert(users).values({
        fullName: details.data.fullName,
        email: challenge.email,
        universityId: details.data.universityId,
        password: passwordHash,
        universityCard: null,
        status: "PENDING",
        role: "USER",
        emailVerifiedAt: challenge.verifiedAt,
      });
      await tx
        .delete(studentRegistrationVerifications)
        .where(eq(studentRegistrationVerifications.id, challenge.id));
      return { success: true as const };
    });

    if (result.success) logInfo("auth.verified_student_registration_created");
    return result;
  } catch (error) {
    logError("auth.verified_student_registration_failed", error);
    return {
      success: false as const,
      error: "Registration could not be completed. Try again or contact the library.",
    };
  }
}
