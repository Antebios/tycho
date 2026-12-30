import { test, expect, Page } from "@playwright/test";

const PIXEL_PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=";

async function installMockTauri(page: Page) {
  await page.addInitScript((pixel) => {
    const entry = (name: string, isDirectory = false) => ({
      name,
      path: `/${name}`,
      isDirectory,
      hidden: false,
      size: isDirectory ? 0 : 1024,
      modified: 1700000000,
      created: 1690000000,
      accessed: 1710000000,
      readonly: false,
    });
    const files = [
      entry("albums", true),
      entry("photo.png"),
      entry("logo.svg"),
      entry("notes.txt"),
    ];
    (window as any).__thumbnailRequests = [];

    const invoke = async (cmd: string, args?: any) => {
      if (cmd === "list_directory") {
        return { path: args?.path ?? "/", entries: files };
      }
      if (cmd === "get_thumbnail") {
        (window as any).__thumbnailRequests.push(args?.path);
        if (args?.path === "/photo.png" || args?.path === "/logo.svg") {
          return { kind: "image", dataUrl: pixel, width: 1, height: 1 };
        }
        return { kind: "unsupported", reason: "No thumbnail" };
      }
      throw new Error(`Unsupported invoke command: ${cmd}`);
    };

    (window as any).__TAURI_INTERNALS__ = { invoke };
  }, PIXEL_PNG);
}

async function runPaletteCommand(page: Page, query: string, name: string) {
  await page.keyboard.press("Control+Shift+P");
  const palette = page.locator(".command-palette");
  await expect(palette).toBeVisible();
  await palette.locator(".command-palette-input").fill(`>${query}`);
  await palette.getByRole("option", { name }).click();
  await expect(palette).toBeHidden();
}

test.beforeEach(async ({ page }) => {
  await installMockTauri(page);
  await page.goto("/");
  await expect(page.locator("tbody [data-file-entry]")).toHaveCount(4);
});

test("thumbnail view previews images and shows icons for other entries", async ({
  page,
}) => {
  await runPaletteCommand(
    page,
    "file lister thumbnail",
    "File Lister: Thumbnail View",
  );

  const canvas = page.locator(".thumbnail-canvas-wrap");
  await expect(canvas).toBeVisible();
  await expect(page.locator(".file-list-table")).toHaveCount(0);
  await expect(canvas.locator(".thumbnail-card")).toHaveCount(4);

  const photo = canvas.locator('[data-file-path="/photo.png"]');
  await expect(photo.locator("img.thumbnail-preview-image")).toHaveAttribute(
    "src",
    PIXEL_PNG,
  );
  await expect(
    canvas.locator('[data-file-path="/logo.svg"] img.thumbnail-preview-image'),
  ).toBeVisible();
  await expect(
    canvas.locator('[data-file-path="/notes.txt"] img'),
  ).toHaveCount(0);
  await expect(canvas.locator('[data-file-path="/albums"] img')).toHaveCount(0);

  const requested = await page.evaluate(
    () => (window as any).__thumbnailRequests as string[],
  );
  expect(requested).not.toContain("/notes.txt");
  expect(requested).not.toContain("/albums");

  await photo.click();
  await expect(photo).toHaveClass(/selected/);
});

test("View > File View menu switches to thumbnail view", async ({ page }) => {
  await page.getByRole("button", { name: "View", exact: true }).click();
  const menu = page.locator('.dropdown-menu[aria-label="View menu"]');
  await menu.getByRole("menuitem", { name: "File View" }).click();
  await menu.getByRole("menuitem", { name: "Thumbnail View" }).click();

  await expect(menu).toBeHidden();
  await expect(page.locator(".thumbnail-canvas-wrap")).toBeVisible();
});

test("thumbnail size slider resizes tiles and persists", async ({ page }) => {
  await runPaletteCommand(
    page,
    "file lister thumbnail",
    "File Lister: Thumbnail View",
  );

  const slider = page.getByRole("slider", { name: "Thumbnail size" });
  await expect(slider).toHaveValue("128");
  await slider.fill("200");

  const canvas = page.locator(".thumbnail-canvas-wrap");
  await expect(canvas).toHaveAttribute("style", /--thumb-size:\s*200px/);
  const box = await canvas
    .locator('[data-file-path="/photo.png"] .thumbnail-preview')
    .boundingBox();
  expect(Math.round(box?.width ?? 0)).toBe(200);

  await page.reload();
  await expect(page.locator(".thumbnail-canvas-wrap")).toHaveAttribute(
    "style",
    /--thumb-size:\s*200px/,
  );
});

test("thumbnail view applies only to the focused split pane", async ({
  page,
}) => {
  await page.locator('[title="Split vertically"]').click();
  const primary = page.locator('[data-pane="primary"]');
  const secondary = page.locator('[data-pane="secondary"]');
  await expect(secondary.locator(".file-list-table")).toBeVisible();

  await secondary.locator("[data-file-entry]").first().click();
  await runPaletteCommand(
    page,
    "file lister thumbnail",
    "File Lister: Thumbnail View",
  );

  await expect(secondary.locator(".thumbnail-canvas-wrap")).toBeVisible();
  const secondaryPhoto = secondary.locator('[data-file-path="/photo.png"]');
  await secondaryPhoto.scrollIntoViewIfNeeded();
  await expect(
    secondaryPhoto.locator("img.thumbnail-preview-image"),
  ).toBeVisible();
  await expect(secondary.getByRole("slider", { name: "Thumbnail size" })).toBeVisible();
  await expect(primary.locator(".file-list-table")).toBeVisible();
  await expect(primary.locator(".thumbnail-canvas-wrap")).toHaveCount(0);
});
