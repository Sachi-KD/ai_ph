import { expect, test, type Page } from "@playwright/test";

async function signIn(page: Page, email: string, password = process.env.SEED_PASSWORD!) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test("the owner signs in, sees the audit log and signs out", async ({ page }) => {
  await signIn(page, "owner@one.test");
  await expect(page.getByRole("heading", { name: "Welcome, Demo Owner" })).toBeVisible();
  await page.getByRole("link", { name: "Audit log" }).click();
  await expect(page.getByRole("cell", { name: "Signed in" }).first()).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/login/);
  await page.goto("/audit");
  await expect(page).toHaveURL(/login/);
});

test("the cashier does not see the audit log and cannot open it", async ({ page }) => {
  await signIn(page, "cashier@one.test");
  await expect(page.getByText("Demo Pharmacy One · Colombo")).toBeVisible();
  await expect(page.getByRole("link", { name: "Audit log" })).toHaveCount(0);
  await page.goto("/audit");
  await expect(page.getByText("This page could not be found")).toBeVisible();
});

test("a wrong password shows a message", async ({ page }) => {
  await signIn(page, "nobody@one.test", "wrong");
  await expect(page.getByRole("alert").filter({ hasText: "incorrect" })).toBeVisible();
});

test("the sign-in page works on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await signIn(page, "admin@demo.test");
  await expect(page.getByText("All pharmacies")).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
