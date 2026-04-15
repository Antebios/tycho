import { test, expect } from "@playwright/test";

test("workspace shell loads", async ({ page }) => {
  await page.goto("/");

  await expect(page.locator(".workspace-shell")).toBeVisible();
  await expect(page.locator(".grid-center")).toBeVisible();
  await expect(page.locator(".activity-bar")).toBeVisible();
});

test("explorer module is visible in shell", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByText("Explorer").first()).toBeVisible();
});
