import { expect, test } from "@playwright/test";

test.setTimeout(120_000);

test("guests can explore without acquiring member authority", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.goto("/sign-in");
  await page.getByRole("link", { name: "Continue as guest" }).click();
  await expect(page).toHaveURL(/\/guest$/);
  await expect(
    page.getByRole("heading", { name: "Explore the library" }),
  ).toBeVisible();
  await expect(page.getByRole("complementary", { name: "Guest access" })).toContainText("Sign in to borrow, save, review, or request titles.");
  await expect(page.getByRole("complementary", { name: "Guest access" })).toContainText("Library books are previews for visitors.");
  await page
    .getByLabel("Search by title, author, ISBN, or subject")
    .fill("NoSuchGuestBook_91827");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "No matching books or resources" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Clear search" }).click();
  await page.goto("/guest?kind=books");
  await expect(page.getByRole("link", { name: "Member sign-in required to borrow" }).first()).toBeVisible();
  const bookLink = page.locator('h2 a[href^="/guest/books/"]').first();
  await expect(bookLink).toBeVisible();
  {
    const title = await bookLink.innerText();
    await bookLink.click();
    await expect(
      page.getByRole("heading", { level: 1, name: title, exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Sign in to request a borrow" }),
    ).toHaveAttribute("href", new RegExp(`/sign-in\\?callbackUrl=${encodeURIComponent(`/books/`)}`));
    await expect(
      page.getByRole("button", { name: /borrow|review|return/i }),
    ).toHaveCount(0);
  }
  expect(
    (await page.context().cookies()).filter((cookie) =>
      cookie.name.includes("session-token"),
    ),
  ).toEqual([]);
  for (const path of ["/my-profile", "/library", "/admin"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/sign-in/);
  }
});

test("guest routes cannot bypass member APIs or submit commands", async ({
  request,
}) => {
  const id = "10000000-0000-4000-8000-000000000001";
  for (const path of [
    "/api/books",
    `/api/books/${id}`,
    "/api/books/genres",
    "/api/books/recommendations",
    "/api/borrow-records",
    "/api/notifications",
    `/api/learning-resources/${id}/download`,
  ]) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(401);
  }
  const command = await request.post("/guest", {
    data: { userId: id, bookId: id },
  });
  expect(command.status()).toBe(405);
  expect(command.headers().allow).toBe("GET, HEAD");
  const invalid = await request.get("/guest/books/not-a-uuid");
  expect(invalid.status()).toBe(404);
});

test("acknowledgments and contact are available to visitors on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/about");
  await expect(
    page.getByRole("heading", { name: "Special thanks", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Houda Benjdida", { exact: true })).toBeVisible();
  const contributors = page.locator("#thanks ul > li");
  await expect(contributors.nth(0)).toHaveText("Anouar Mohamed");
  await expect(contributors.nth(1)).toHaveText("Houda Benjdida");
  await expect(page.locator("#thanks p")).not.toContainText("Houda Benjdida");
  await expect(page.getByText("Fellah Youssef", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("link", { name: /Contact maintainers on GitHub/ }),
  ).toHaveAttribute(
    "href",
    "https://github.com/AnouarMohamed/Mundia_library/issues/new/choose",
  );
  await expect(page.getByRole("link", { name: /coffee|donate/i })).toHaveCount(
    0,
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
