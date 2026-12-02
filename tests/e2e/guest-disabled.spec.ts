import { expect, test } from "@playwright/test";

test("the guest kill switch hides entry and denies direct and prefetched pages", async ({
  page,
  request,
}) => {
  test.skip(
    process.env.GUEST_ACCESS_ENABLED !== "false",
    "Run against a server with GUEST_ACCESS_ENABLED=false",
  );
  test.setTimeout(120_000);
  await page.goto("/sign-in");
  await expect(
    page.getByRole("link", { name: "Continue as guest" }),
  ).toHaveCount(0);
  for (const path of [
    "/guest",
    "/guest/books/10000000-0000-4000-8000-000000000001",
    "/guest/resources/10000000-0000-4000-8000-000000000001",
  ]) {
    expect((await request.get(path)).status()).toBe(404);
    expect(
      (
        await request.get(path, {
          headers: { "next-router-prefetch": "1", purpose: "prefetch" },
        })
      ).status(),
    ).toBe(404);
  }
  expect((await request.get("/about")).status()).toBe(200);
});
