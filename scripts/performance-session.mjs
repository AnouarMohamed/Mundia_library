import { encode } from "next-auth/jwt";

/** Supply a real member cookie remotely; admit seeded identities only locally. */
export async function performanceHeaders(baseUrl, suppliedCookie) {
  if (suppliedCookie) return { Cookie: suppliedCookie };
  const local = new Set(["127.0.0.1", "localhost", "[::1]"]);
  const target = new URL(baseUrl);
  const database = new URL(process.env.DATABASE_URL || "http://invalid");
  const secret = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  if (
    process.env.ALLOW_TEST_FIXTURES !== "true" ||
    !["development", "test", "staging"].includes(
      process.env.APP_ENV || "development",
    ) ||
    !local.has(target.hostname) ||
    target.protocol !== "http:" ||
    !local.has(database.hostname) ||
    !secret
  ) {
    throw new Error(
      "Authenticated catalogue benchmarks require BENCH_SESSION_COOKIE or LOADTEST_SESSION_COOKIE. Automatic fixture sessions are restricted to an explicitly enabled local test database and server.",
    );
  }
  const cookieName = "authjs.session-token";
  const id = "00000000-0000-4000-8000-000000000001";
  const token = await encode({
    secret,
    salt: cookieName,
    maxAge: 900,
    token: {
      id,
      sub: id,
      name: "Performance fixture",
      role: "USER",
      status: "APPROVED",
      authenticationMethod: "local-credentials",
    },
  });
  return { Cookie: `${cookieName}=${token}` };
}
