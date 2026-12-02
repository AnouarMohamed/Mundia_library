import { afterEach, describe, expect, it, vi } from "vitest";
import { decode } from "next-auth/jwt";
import { performanceHeaders } from "./performance-session.mjs";

afterEach(() => vi.unstubAllEnvs());

describe("performance fixture sessions", () => {
  it("requires an explicit cookie for remote targets", async () => {
    vi.stubEnv("ALLOW_TEST_FIXTURES", "true");
    vi.stubEnv(
      "DATABASE_URL",
      "postgresql://fixture:fixture@127.0.0.1/fixture",
    );
    vi.stubEnv("AUTH_SECRET", "local-test-secret");
    await expect(
      performanceHeaders("https://library.example.edu"),
    ).rejects.toThrow("restricted");
    await expect(
      performanceHeaders("https://library.example.edu", "session=provided"),
    ).resolves.toEqual({ Cookie: "session=provided" });
  });
  it("creates a short local member session only for explicit fixtures", async () => {
    vi.stubEnv("ALLOW_TEST_FIXTURES", "true");
    vi.stubEnv(
      "DATABASE_URL",
      "postgresql://fixture:fixture@127.0.0.1/fixture",
    );
    vi.stubEnv("AUTH_SECRET", "local-test-secret");
    const headers = await performanceHeaders("http://127.0.0.1:3000");
    const token = await decode({
      secret: "local-test-secret",
      salt: "authjs.session-token",
      token: headers.Cookie.split("=")[1],
    });
    expect(token?.sub).toBe("00000000-0000-4000-8000-000000000001");
    expect(token?.exp - token?.iat).toBe(900);
    vi.stubEnv("APP_ENV", "production");
    await expect(performanceHeaders("http://127.0.0.1:3000")).rejects.toThrow(
      "restricted",
    );
  });
});
