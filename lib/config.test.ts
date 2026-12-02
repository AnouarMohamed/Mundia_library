import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const managedKeys = [
  "NODE_ENV",
  "NEXT_PHASE",
  "APP_ENV",
  "NEXTAUTH_URL",
  "AUTH_MODE",
  "DATABASE_URL",
  "RATE_LIMIT_BACKEND",
  "AUTH_SECRET",
  "NEXTAUTH_SECRET",
  "UPSTASH_REDIS_URL",
  "UPSTASH_REDIS_TOKEN",
  "TRUST_PROXY_HEADERS",
  "DISABLE_RATE_LIMIT",
  "ALLOW_PUBLIC_SIGNUP",
  "ENABLE_VERIFIED_STUDENT_SIGNUP",
  "STUDENT_EMAIL_DOMAINS",
  "STUDENT_REGISTRATION_SENDER_EMAIL",
  "STUDENT_REGISTRATION_SENDER_NAME",
  "BREVO_API_KEY",
  "RESEND_TOKEN",
  "ENABLE_WORKFLOWS",
  "OIDC_ISSUER",
  "OIDC_CLIENT_ID",
  "OIDC_CLIENT_SECRET",
  "OIDC_ALLOWED_EMAIL_DOMAINS",
  "ENABLE_LOCAL_CREDENTIALS",
] as const;

const originalValues = new Map(
  managedKeys.map((key) => [key, process.env[key]]),
);

const setValidProductionEnvironment = () => {
  process.env.APP_ENV = "production";
  process.env.NEXTAUTH_URL = "https://library.example.test";
  process.env.AUTH_MODE = "oidc";
  process.env.DATABASE_URL = "postgresql://example:example@localhost/example";
  process.env.RATE_LIMIT_BACKEND = "redis";
  process.env.AUTH_SECRET = "test-secret-with-sufficient-entropy";
  process.env.UPSTASH_REDIS_URL = "https://redis.example.test";
  process.env.UPSTASH_REDIS_TOKEN = "test-token";
  process.env.TRUST_PROXY_HEADERS = "true";
  process.env.DISABLE_RATE_LIMIT = "false";
  process.env.ALLOW_PUBLIC_SIGNUP = "false";
  process.env.ENABLE_WORKFLOWS = "false";
  process.env.OIDC_ISSUER = "https://identity.example.test/tenant";
  process.env.OIDC_CLIENT_ID = "library-bff";
  process.env.OIDC_CLIENT_SECRET = "test-client-secret";
  process.env.OIDC_ALLOWED_EMAIL_DOMAINS = "student.example.test";
  process.env.ENABLE_LOCAL_CREDENTIALS = "false";
};

describe("production configuration", { concurrent: false }, () => {
  beforeEach(() => {
    vi.resetModules();
    setValidProductionEnvironment();
  });

  afterEach(() => {
    for (const key of managedKeys) {
      const original = originalValues.get(key);
      if (original === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = original;
      }
    }
    vi.resetModules();
  });

  it("accepts an explicit fail-closed production configuration", async () => {
    await expect(import("@/lib/config")).resolves.toBeDefined();
  });

  it("rejects an implicit deployment tier in a production runtime", async () => {
    process.env.NODE_ENV = "production";
    delete process.env.APP_ENV;

    await expect(import("@/lib/config")).rejects.toThrow(
      /APP_ENV must be explicitly set/,
    );
  });

  it.each(["development", "test"])(
    "rejects APP_ENV=%s in a production runtime",
    async (appEnvironment) => {
      process.env.NODE_ENV = "production";
      process.env.APP_ENV = appEnvironment;
      delete process.env.NEXT_PHASE;

      await expect(import("@/lib/config")).rejects.toThrow(
        /production runtime requires APP_ENV=staging or APP_ENV=production/,
      );
    },
  );

  it("permits an explicit local tier only during the Next production build phase", async () => {
    process.env.NODE_ENV = "production";
    process.env.APP_ENV = "development";
    process.env.NEXT_PHASE = "phase-production-build";

    await expect(import("@/lib/config")).resolves.toBeDefined();
  });

  it("rejects production without distributed rate-limit storage", async () => {
    delete process.env.UPSTASH_REDIS_URL;

    await expect(import("@/lib/config")).rejects.toThrow(/UPSTASH_REDIS_URL/);
  });

  it("accepts PostgreSQL as the distributed rate-limit backend", async () => {
    process.env.RATE_LIMIT_BACKEND = "postgres";
    delete process.env.UPSTASH_REDIS_URL;
    delete process.env.UPSTASH_REDIS_TOKEN;

    const { default: config } = await import("@/lib/config");
    expect(config.env.rateLimitBackend).toBe("postgres");
  });

  it("rejects production security bypasses", async () => {
    process.env.DISABLE_RATE_LIMIT = "true";

    await expect(import("@/lib/config")).rejects.toThrow(
      /DISABLE_RATE_LIMIT is forbidden/,
    );
  });

  it("rejects rate-limit bypasses in staging", async () => {
    process.env.APP_ENV = "staging";
    process.env.DISABLE_RATE_LIMIT = "true";

    await expect(import("@/lib/config")).rejects.toThrow(
      /DISABLE_RATE_LIMIT is forbidden/,
    );
  });

  it("rejects production without complete institutional OIDC settings", async () => {
    delete process.env.OIDC_CLIENT_SECRET;

    await expect(import("@/lib/config")).rejects.toThrow(/OIDC_CLIENT_SECRET/);
  });

  it("rejects a non-HTTPS or non-exact institutional issuer", async () => {
    process.env.OIDC_ISSUER =
      "http://identity.example.test/tenant?not-exact=true";

    await expect(import("@/lib/config")).rejects.toThrow(
      /Invalid environment variables/,
    );
  });

  it("forbids local credentials when the protected tier selects OIDC", async () => {
    process.env.ENABLE_LOCAL_CREDENTIALS = "true";

    await expect(import("@/lib/config")).rejects.toThrow(
      /ENABLE_LOCAL_CREDENTIALS is forbidden when AUTH_MODE=oidc/,
    );
  });

  it("requires OIDC in staging too", async () => {
    process.env.APP_ENV = "staging";
    delete process.env.OIDC_ISSUER;

    await expect(import("@/lib/config")).rejects.toThrow(/OIDC_ISSUER/);
  });

  it("requires an explicit authentication mode in protected tiers", async () => {
    process.env.APP_ENV = "staging";
    delete process.env.AUTH_MODE;

    await expect(import("@/lib/config")).rejects.toThrow(
      /AUTH_MODE must be explicitly set/,
    );
  });

  it("admits an explicit invitation-only local mode in production", async () => {
    process.env.AUTH_MODE = "local";
    process.env.ENABLE_LOCAL_CREDENTIALS = "true";
    delete process.env.OIDC_ISSUER;
    delete process.env.OIDC_CLIENT_ID;
    delete process.env.OIDC_CLIENT_SECRET;
    delete process.env.OIDC_ALLOWED_EMAIL_DOMAINS;

    const { default: config } = await import("@/lib/config");
    expect(config.env.localCredentialsEnabled).toBe(true);
    expect(config.env.oidc.enabled).toBe(false);
    expect(config.env.allowPublicSignup).toBe(false);
  });

  it("allows verified signup only with a local credential authority and mail sender", async () => {
    process.env.AUTH_MODE = "local";
    process.env.ENABLE_LOCAL_CREDENTIALS = "true";
    process.env.ENABLE_VERIFIED_STUDENT_SIGNUP = "true";
    process.env.STUDENT_REGISTRATION_SENDER_EMAIL =
      "library@example.test";
    process.env.BREVO_API_KEY = "test-brevo-key";
    delete process.env.OIDC_ISSUER;
    delete process.env.OIDC_CLIENT_ID;
    delete process.env.OIDC_CLIENT_SECRET;
    delete process.env.OIDC_ALLOWED_EMAIL_DOMAINS;

    const { default: config } = await import("@/lib/config");
    expect(config.env.enableVerifiedStudentSignup).toBe(true);
    expect(config.env.studentEmailDomains).toEqual(["mundiapolis.ma"]);
  });

  it("rejects verified signup when no delivery sender is configured", async () => {
    process.env.AUTH_MODE = "local";
    process.env.ENABLE_LOCAL_CREDENTIALS = "true";
    process.env.ENABLE_VERIFIED_STUDENT_SIGNUP = "true";
    process.env.BREVO_API_KEY = "test-brevo-key";
    delete process.env.OIDC_ISSUER;
    delete process.env.OIDC_CLIENT_ID;
    delete process.env.OIDC_CLIENT_SECRET;
    delete process.env.OIDC_ALLOWED_EMAIL_DOMAINS;

    await expect(import("@/lib/config")).rejects.toThrow(
      /STUDENT_REGISTRATION_SENDER_EMAIL is required/,
    );
  });

  it("requires an explicit local-credential opt-in for local mode", async () => {
    process.env.AUTH_MODE = "local";
    delete process.env.ENABLE_LOCAL_CREDENTIALS;
    delete process.env.OIDC_ISSUER;
    delete process.env.OIDC_CLIENT_ID;
    delete process.env.OIDC_CLIENT_SECRET;
    delete process.env.OIDC_ALLOWED_EMAIL_DOMAINS;

    await expect(import("@/lib/config")).rejects.toThrow(
      /ENABLE_LOCAL_CREDENTIALS=true is required/,
    );
  });

  it("rejects mixed OIDC and local authorities in protected tiers", async () => {
    process.env.AUTH_MODE = "local";
    process.env.ENABLE_LOCAL_CREDENTIALS = "true";

    await expect(import("@/lib/config")).rejects.toThrow(
      /OIDC configuration must be unset/,
    );
  });

  it("keeps deterministic password login available in test by default", async () => {
    process.env.APP_ENV = "test";
    delete process.env.ENABLE_LOCAL_CREDENTIALS;

    const { default: config } = await import("@/lib/config");
    expect(config.env.localCredentialsEnabled).toBe(true);
  });
});
