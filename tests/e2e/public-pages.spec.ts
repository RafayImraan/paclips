import { expect, test } from "@playwright/test";

test("public landing page renders PACLIPS navigation", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/PACLIPS/);
  await expect(page.getByRole("navigation").first()).toBeVisible();
});

test("campaign board separates PACLIPS and external opportunities", async ({ page }) => {
  await page.goto("/campaigns");
  await expect(page.getByRole("tab", { name: /PACLIPS Campaigns/ })).toBeVisible();
  await expect(page.getByRole("tab", { name: /Global Drops/ })).toBeVisible();
});

test("brand inquiry form exposes the short core fields", async ({ page }) => {
  await page.goto("/for-brands");
  await page.getByRole("button", { name: /Launch a campaign/ }).click();
  await expect(page.getByLabel(/Your name/)).toBeVisible();
  await expect(page.getByLabel(/Brand or channel/)).toBeVisible();
  await expect(page.getByLabel(/Brief idea/)).toBeVisible();
});
