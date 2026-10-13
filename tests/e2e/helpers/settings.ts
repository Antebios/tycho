import type { Page } from "@playwright/test";

/** Opens Settings the way a user does: Activity Bar gear → Manage → Settings. */
export async function openSettings(page: Page): Promise<void> {
  await page
    .getByRole("navigation", { name: "Activity" })
    .getByRole("button", { name: "Manage", exact: true })
    .click();
  await page
    .getByRole("menu", { name: "Manage" })
    .getByRole("menuitem", { name: /^Settings/ })
    .click();
}
