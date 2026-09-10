import { test, expect, type Page } from "@playwright/test";

async function openAppearanceSettings(page: Page) {
  await page.locator('.activity-btn[aria-label="Settings"]').click();
  await page.getByText("More settings…").click();
  const dialog = page.locator(".settings-dialog");
  await expect(dialog).toBeVisible();
  await dialog.getByText("Appearance", { exact: true }).click();
  return dialog;
}

async function chooseOption(page: Page, label: string, option: string) {
  await page.getByRole("button", { name: label }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}

test.describe("Settings navigation", () => {
  test("keeps keyboard focus in the dialog and closes with Escape", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator(".workspace-shell")).toBeVisible();

    await page.locator('.activity-btn[aria-label="Settings"]').click();
    await page.getByText("More settings…").click();
    const dialog = page.locator(".settings-dialog");
    const closeButton = dialog.getByRole("button", {
      name: "Close settings",
    });
    await expect(dialog).toBeVisible();

    await expect(closeButton).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(dialog.locator(":focus")).not.toHaveCount(0);
    await expect(closeButton).not.toBeFocused();

    await page.keyboard.press("Tab");
    await expect(closeButton).toBeFocused();

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("filters grouped categories and uses a compact rail in a narrow dialog", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator(".workspace-shell")).toBeVisible();

    await page.locator('.activity-btn[aria-label="Settings"]').click();
    await page.getByText("More settings…").click();
    const dialog = page.locator(".settings-dialog");
    const categories = dialog.locator(".settings-dialog-categories");
    await expect(dialog).toBeVisible();
    await expect(
      categories.getByRole("button", { name: "General" }),
    ).toHaveAttribute("aria-current", "page");
    await dialog.evaluate((element) => {
      element.style.width = "580px";
    });
    await expect(categories).toHaveCSS("flex-direction", "row");
    await expect(categories).toHaveCSS("overflow-x", "auto");
    expect(
      await categories.evaluate((element) => element.scrollWidth > element.clientWidth),
    ).toBe(true);

    const search = dialog.getByRole("searchbox", {
      name: "Search settings categories",
    });
    await search.fill("terminal");
    await expect(dialog.getByRole("button", { name: "Terminal" })).toBeVisible();
    await expect(dialog.getByRole("button", { name: "Appearance" })).toBeHidden();

    await dialog.getByRole("button", { name: "Terminal" }).click();
    await expect(dialog.getByRole("heading", { name: "Profiles" })).toBeVisible();
    await expect(
      categories.getByRole("button", { name: "Terminal" }),
    ).toHaveAttribute("aria-current", "page");

    await search.fill("");
    await dialog.getByRole("button", { name: "File Lister" }).click();
    await expect(
      dialog.getByRole("heading", { name: "Control layout" }),
    ).toBeVisible();
  });

  test("keeps every category reachable from the narrow rail", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".workspace-shell")).toBeVisible();

    await page.locator('.activity-btn[aria-label="Settings"]').click();
    await page.getByText("More settings…").click();
    const dialog = page.locator(".settings-dialog");
    const categories = dialog.locator(".settings-dialog-categories");
    await expect(dialog).toBeVisible();
    await dialog.evaluate((element) => {
      element.style.width = "580px";
    });

    for (const name of [
      "General",
      "Appearance",
      "Activity Bar",
      "Main Toolbar",
      "Status Bar",
      "File List Columns",
      "File Lister",
      "Context Menu",
      "Terminal",
      "File Operations",
      "Extensions",
    ]) {
      const category = categories.getByRole("button", { name });
      await category.click();
      await expect(category).toHaveAttribute("aria-current", "page");
    }
  });

  test("persists the selected context-menu experience per profile", async ({
    page,
  }) => {
    await page.goto("/");
    await page.locator('.activity-btn[aria-label="Settings"]').click();
    await page.getByText("More settings…").click();
    const dialog = page.locator(".settings-dialog");

    await dialog.getByRole("button", { name: "Context Menu" }).click();
    await expect(
      dialog.getByRole("heading", { name: "Menu experience" }),
    ).toBeVisible();
    await dialog.getByRole("radio", { name: "Native" }).check();

    await expect
      .poll(() =>
        page.evaluate(() => {
          const stored = localStorage.getItem("tycho:settings");
          return stored ? JSON.parse(stored).contextMenu?.experience : null;
        }),
      )
      .toBe("native");
  });

  test("aligns File Lister default toggles wide and stacks them in a narrow dialog", async ({
    page,
  }) => {
    await page.goto("/");
    await page.locator('.activity-btn[aria-label="Settings"]').click();
    await page.getByText("More settings…").click();
    const dialog = page.locator(".settings-dialog");
    await dialog.evaluate((element) => {
      element.style.width = "900px";
    });
    await dialog.getByRole("button", { name: "File Lister" }).click();

    const firstDefault = dialog.locator(".lister-default-option-group").first();
    const description = firstDefault.locator(".lister-default-option-copy");
    const toggles = firstDefault.locator(".lister-default-toggle-group");
    const wideDescriptionBox = await description.boundingBox();
    const wideToggleBox = await toggles.boundingBox();
    expect(wideDescriptionBox).not.toBeNull();
    expect(wideToggleBox).not.toBeNull();
    if (!wideDescriptionBox || !wideToggleBox) return;
    expect(wideToggleBox.x).toBeGreaterThan(wideDescriptionBox.x);
    expect(Math.abs(wideToggleBox.y - wideDescriptionBox.y)).toBeLessThan(20);

    await dialog.evaluate((element) => {
      element.style.width = "580px";
    });
    const narrowDescriptionBox = await description.boundingBox();
    const narrowToggleBox = await toggles.boundingBox();
    expect(narrowDescriptionBox).not.toBeNull();
    expect(narrowToggleBox).not.toBeNull();
    if (!narrowDescriptionBox || !narrowToggleBox) return;
    expect(narrowToggleBox.y).toBeGreaterThan(narrowDescriptionBox.y);
  });
});

test.describe("Appearance themes", () => {
  test("opens Settings dropdowns above the dialog and applies a selection", async ({
    page,
  }) => {
    await page.goto("/");
    const dialog = await openAppearanceSettings(page);
    const themeSource = dialog.getByRole("button", { name: "Theme source" });

    await themeSource.click();
    const listbox = page.getByRole("listbox", { name: "Theme source" });
    await expect(listbox).toBeVisible();
    await expect(listbox).toHaveCSS("z-index", "10015");

    await page.getByRole("option", { name: "System", exact: true }).click();
    await expect(themeSource).toContainText("System");
    await expect(listbox).toBeHidden();
    await expect
      .poll(() =>
        page.evaluate(() => {
          const stored = localStorage.getItem("tycho:settings");
          return stored ? JSON.parse(stored).appearance?.source : null;
        }),
      )
      .toBe("system");
  });

  test("persists and resets Settings dialog geometry", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".workspace-shell")).toBeVisible();
    const dialog = await openAppearanceSettings(page);
    const initialBox = await dialog.boundingBox();
    expect(initialBox).not.toBeNull();
    if (!initialBox) return;

    await page.mouse.move(
      initialBox.x + initialBox.width - 2,
      initialBox.y + initialBox.height - 2,
    );
    await page.mouse.down();

    await expect(
      dialog
        .locator(".settings-dialog-categories")
        .getByRole("button", { name: "Appearance" }),
    ).toHaveAttribute("aria-current", "page");
    await page.mouse.move(
      initialBox.x + initialBox.width + 80,
      initialBox.y + initialBox.height + 60,
    );
    await page.mouse.up();

    await expect(dialog).toBeVisible();
    const resizedBox = await dialog.boundingBox();
    expect(resizedBox?.width).toBeGreaterThan(initialBox.width + 40);
    expect(resizedBox?.height).toBeGreaterThan(initialBox.height + 20);

    await dialog.getByRole("button", { name: "Close settings" }).click();
    await page.locator('.activity-btn[aria-label="Settings"]').click();
    await page.getByText("More settings…").click();
    const reopenedBox = await dialog.boundingBox();
    expect(reopenedBox?.width).toBeGreaterThan(initialBox.width + 40);
    expect(reopenedBox?.height).toBeGreaterThan(initialBox.height + 20);

    const header = dialog.locator(".settings-dialog-header");
    const headerBox = await header.boundingBox();
    expect(headerBox).not.toBeNull();
    if (!headerBox) return;
    await page.mouse.move(headerBox.x + 60, headerBox.y + headerBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(headerBox.x + 140, headerBox.y + headerBox.height / 2 + 50);
    await page.mouse.up();

    const movedBox = await dialog.boundingBox();
    expect(movedBox?.x).toBeGreaterThan(reopenedBox!.x + 60);
    expect(movedBox?.y).toBeGreaterThan(reopenedBox!.y + 30);

    await dialog.getByRole("button", { name: "Close settings" }).click();
    await page.locator('.activity-btn[aria-label="Settings"]').click();
    await page.getByText("More settings…").click();
    const repositionedBox = await dialog.boundingBox();
    expect(repositionedBox?.x).toBeGreaterThan(reopenedBox!.x + 60);
    expect(repositionedBox?.y).toBeGreaterThan(reopenedBox!.y + 30);

    await dialog
      .getByRole("button", { name: "Reset settings window size and position" })
      .click();
    const resetBox = await dialog.boundingBox();
    expect(resetBox?.width).toBeLessThanOrEqual(initialBox.width + 1);
    expect(resetBox?.height).toBeLessThanOrEqual(initialBox.height + 1);
    const viewport = page.viewportSize();
    expect(resetBox?.x).toBeCloseTo((viewport!.width - resetBox!.width) / 2, 0);
    expect(resetBox?.y).toBeCloseTo((viewport!.height - resetBox!.height) / 2, 0);
  });

  test("switches to Matte Black and persists the semantic palette", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator(".workspace-shell")).toBeVisible();
    const dialog = await openAppearanceSettings(page);

    await chooseOption(page, "Tycho theme", "Matte Black");
    await expect(page.locator("html")).toHaveAttribute(
      "data-theme-source",
      "tycho",
    );
    await expect(page.locator("html")).toHaveAttribute(
      "data-theme-id",
      "matte-black",
    );
    expect(
      await page
        .locator("html")
        .evaluate((element) =>
          getComputedStyle(element)
            .getPropertyValue("--theme-app-background")
            .trim(),
        ),
    ).toBe("#121212");
    expect(
      await page
        .locator("html")
        .evaluate((element) =>
          getComputedStyle(element).getPropertyValue("--theme-accent").trim(),
        ),
    ).toBe("#f59e0b");

    await dialog.locator(".settings-dialog-close").click();
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute(
      "data-theme-id",
      "matte-black",
    );
  });

  test("System source follows live light and dark preferences", async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    await expect(page.locator(".workspace-shell")).toBeVisible();
    await openAppearanceSettings(page);

    await chooseOption(page, "Theme source", "System");
    await expect(page.locator("html")).toHaveAttribute(
      "data-theme-id",
      "tycho-light",
    );
    await expect(page.locator("html")).toHaveCSS("color-scheme", "light");

    await page.emulateMedia({ colorScheme: "dark" });
    await expect(page.locator("html")).toHaveAttribute(
      "data-theme-id",
      "dense-power-user",
    );
    await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
  });

  test("applies style toggle and font preferences at the root boundary", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator(".workspace-shell")).toBeVisible();
    const dialog = await openAppearanceSettings(page);

    const densityGroup = dialog.getByRole("group", {
      name: "Appearance layout density",
    });
    const radiusGroup = dialog.getByRole("group", { name: "Corner radius" });
    const spacious = densityGroup.getByRole("button", { name: "Spacious" });
    const rounded = radiusGroup.getByRole("button", { name: "Rounded" });

    await expect(densityGroup.locator('[aria-pressed="true"]')).toHaveCount(1);
    await expect(radiusGroup.locator('[aria-pressed="true"]')).toHaveCount(1);
    await spacious.focus();
    await page.keyboard.press("Space");
    await rounded.focus();
    await page.keyboard.press("Enter");

    await expect(spacious).toHaveAttribute("aria-pressed", "true");
    await expect(rounded).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("html")).toHaveAttribute(
      "data-density",
      "spacious",
    );
    await dialog.getByLabel("UI font family").fill("Atkinson Hyperlegible");
    await dialog.getByLabel("Monospace font family").fill("Iosevka");

    await expect(page.locator("html")).toHaveAttribute(
      "data-radius",
      "rounded",
    );
    expect(
      await page
        .locator("html")
        .evaluate((element) => element.style.getPropertyValue("--font-ui")),
    ).toBe("Atkinson Hyperlegible");
    expect(
      await page
        .locator("html")
        .evaluate((element) => element.style.getPropertyValue("--font-mono")),
    ).toBe("Iosevka");

    await dialog.evaluate((element) => {
      element.style.width = "580px";
    });
    const densityBox = await densityGroup.boundingBox();
    const radiusBox = await radiusGroup.boundingBox();
    expect(densityBox).not.toBeNull();
    expect(radiusBox).not.toBeNull();
    if (!densityBox || !radiusBox) return;
    expect(radiusBox.y).toBeGreaterThan(densityBox.y);
    expect(
      await densityGroup.evaluate(
        (element) => element.scrollWidth <= element.clientWidth,
      ),
    ).toBe(true);
    expect(
      await radiusGroup.evaluate(
        (element) => element.scrollWidth <= element.clientWidth,
      ),
    ).toBe(true);
  });
});

test.describe("Icon rendering", () => {
  test("switches file and product icon themes and persists None", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator(".workspace-shell")).toBeVisible();
    const dialog = await openAppearanceSettings(page);

    const filePreview = dialog.getByLabel("File icon theme preview");
    const productPreview = dialog.getByLabel("Product icon theme preview");
    await expect(filePreview.locator(".tycho-icon").first()).toBeVisible();
    await expect(productPreview.locator(".tycho-icon").first()).toBeVisible();

    await chooseOption(page, "File icon theme", "None");
    await expect(filePreview.locator(".tycho-icon")).toHaveCount(0);
    await chooseOption(page, "Product icon theme", "None");
    await expect(productPreview.locator(".tycho-icon")).toHaveCount(0);

    await page.reload();
    const reloadedDialog = await openAppearanceSettings(page);
    await expect(
      reloadedDialog.getByRole("button", { name: "File icon theme" }),
    ).toHaveText("None");
    await expect(
      reloadedDialog.getByRole("button", { name: "Product icon theme" }),
    ).toHaveText("None");

    await chooseOption(page, "File icon theme", "Monochrome");
    await expect(
      reloadedDialog
        .getByLabel("File icon theme preview")
        .locator(".tycho-icon")
        .first(),
    ).toBeVisible();
    await chooseOption(page, "Product icon theme", "Codicons");
    await expect(
      reloadedDialog
        .getByLabel("Product icon theme preview")
        .locator(".tycho-icon")
        .first(),
    ).toBeVisible();
  });

  /*
   * Icons resolve through the icon theme store at runtime, so a broken theme
   * load does not fail the build, typecheck, or any other test — every surface
   * just renders nothing where an icon should be. The store also starts empty
   * and fills in asynchronously, so the assertion has to be that real artwork
   * eventually lands, not merely that an element exists.
   *
   * The predecessor of this test guarded the Material Symbols ligature font,
   * whose failure mode was rendering token text ("home", "desktop_windows") as
      await expect(
        dialog.getByRole("button", { name: "Terminal" }),
      ).toHaveAttribute("aria-current", "page");
   * literal words. That font is gone; this is the equivalent guard for the
   * theme-driven pipeline.
   */
  test("renders theme icon artwork on the shell chrome", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".workspace-shell")).toBeVisible();

    const icon = page.locator(".activity-btn .tycho-icon").first();
    await expect(icon).toBeVisible();

    // An icon that resolved carries real artwork; one that fell through to the
    // "none" branch never renders at all, and a zero-size box means the sizing
    // contract broke.
    const box = await icon.boundingBox();
    expect(box?.width).toBeGreaterThan(0);
    expect(box?.height).toBeGreaterThan(0);

    expect(
      await icon.evaluate((element) => element.tagName.toLowerCase()),
    ).toBe("svg");
    expect(
      await icon.evaluate((element) => element.innerHTML.trim().length),
    ).toBeGreaterThan(0);

    // Monochrome artwork must inherit the colour theme rather than carry its
    // own fills, which is what `data-icon-color` selects on.
    expect(await icon.getAttribute("data-icon-color")).toBe("mono");

    // The main toolbar resolves its icons through a separate lookup table, so
    // cover a second surface to catch a partially-populated registry.
    const toolbarIcon = page.locator(".main-toolbar-btn .tycho-icon").first();
    await expect(toolbarIcon).toBeVisible();
    expect(
      await toolbarIcon.evaluate((element) => element.innerHTML.trim().length),
    ).toBeGreaterThan(0);
  });

  /*
   * The Material Symbols ligature font was removed in the icon-theming
   * consolidation. If it ever comes back, every `.tycho-icon` sizing rule
   * silently competes with a `font-size` rule again.
   */
  test("no longer loads the Material Symbols ligature font", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator(".workspace-shell")).toBeVisible();
    await page.evaluate(() => document.fonts.ready);

    /*
     * `document.fonts.check` is not usable here: it answers "can this text be
     * rendered?", which is true via fallback even for a family that was never
     * loaded. Enumerating the registered faces is the assertion that actually
     * distinguishes present from absent.
     */
    expect(
      await page.evaluate(() =>
        Array.from(document.fonts).some((face) =>
          face.family.includes("Material Symbols"),
        ),
      ),
    ).toBe(false);
    await expect(page.locator(".material-symbols-outlined")).toHaveCount(0);
  });
});
