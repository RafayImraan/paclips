import { expect, test } from "@playwright/test";

test("public landing page renders PACLIPS navigation", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/PACLIPS/);
  await expect(page.getByRole("navigation").first()).toBeVisible();
});

test("campaign board separates PACLIPS campaigns from verified Pakistan-eligible partner briefs", async ({ page }) => {
  await page.goto("/campaigns");
  await expect(page.getByRole("tab", { name: /PACLIPS Campaigns/ })).toBeVisible();
  await expect(page.getByRole("tab", { name: /Global Drops/ })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Partner campaigns." })).toBeVisible();
  await expect(page.getByText(/verified for Pakistan-based creators/i)).toBeVisible();
});

test("brand inquiry form exposes the short core fields", async ({ page }) => {
  await page.goto("/for-brands");
  await page.getByRole("button", { name: /Launch a campaign/ }).click();
  await expect(page.getByLabel(/Your name/)).toBeVisible();
  await expect(page.getByLabel(/Brand or channel/)).toBeVisible();
  await expect(page.getByLabel(/Brief idea/)).toBeVisible();
});

test("Studio discovery page explains local editing and the URL-only handoff", async ({ page }) => {
  await page.goto("/studio");
  await expect(page).toHaveTitle(/PACLIPS Studio/);
  await expect(page.getByRole("heading", { level: 1, name: /Edit on your machine.*Post on your account/ })).toBeVisible();
  await expect(page.getByText(/Your clip is processed on your computer/)).toBeVisible();
  await expect(page.getByText(/submit the public URL in your PACLIPS dashboard/)).toBeVisible();
  await expect(page.getByText(/installer is not available for public download yet/)).toBeVisible();
  await expect(page.getByText(/plan features, pricing, and checkout are not active yet/)).toBeVisible();
  await expect(page.getByRole("link", { name: /Browse funded briefs/ })).toHaveAttribute("href", "/campaigns");
});

test("creator guide links to PACLIPS Studio discovery", async ({ page }) => {
  await page.goto("/for-creators");
  await expect(page.getByRole("link", { name: /Explore PACLIPS Studio/ })).toHaveAttribute("href", "/studio");
});
