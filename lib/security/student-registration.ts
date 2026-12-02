import { createHash, randomBytes } from "node:crypto";

export const EMAIL_VERIFICATION_TTL_MS = 30 * 60 * 1000;
export const EMAIL_VERIFICATION_RESEND_COOLDOWN_MS = 60 * 1000;

const VERIFICATION_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export const createEmailVerificationToken = () => {
  const token = randomBytes(32).toString("base64url");
  return {
    token,
    tokenHash: hashEmailVerificationToken(token),
  };
};

export const hashEmailVerificationToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");

export const isEmailVerificationToken = (token: string) =>
  VERIFICATION_TOKEN_PATTERN.test(token);

export const isAllowedStudentEmail = (
  email: string,
  allowedDomains: readonly string[],
) => {
  const normalized = email.trim().toLowerCase();
  const at = normalized.lastIndexOf("@");
  if (at <= 0 || at === normalized.length - 1) return false;

  const domain = normalized.slice(at + 1);
  return allowedDomains.some(
    (allowedDomain) => domain === allowedDomain.trim().toLowerCase(),
  );
};

export const createEmailVerificationLink = (
  applicationUrl: string,
  token: string,
) => {
  if (!isEmailVerificationToken(token)) {
    throw new Error("Email verification token is invalid");
  }

  let configuredOrigin: URL;
  try {
    configuredOrigin = new URL(applicationUrl);
  } catch {
    throw new Error("Application URL is not a safe verification origin");
  }
  if (
    !new Set(["https:", "http:"]).has(configuredOrigin.protocol) ||
    configuredOrigin.username ||
    configuredOrigin.password ||
    configuredOrigin.search ||
    configuredOrigin.hash
  ) {
    throw new Error("Application URL is not a safe verification origin");
  }

  // Fragments are not sent in HTTP requests or referrer headers. The page
  // submits the token only after the student explicitly confirms verification.
  const url = new URL("/verify-email", configuredOrigin.origin);
  url.hash = token;
  return url.toString();
};
