import { test, expect, Page } from "@playwright/test";

/**
 * MVP2 Phase 8: Preview Pane Polish (§15) + Copy Path Variants (§16).
 * (§17 Type-Ahead already has dedicated E2E coverage in
 * search-panel-and-type-ahead.spec.ts.)
 */
async function installMockTauri(page: Page) {
  await page.addInitScript(() => {
    const files = [
      {
        name: "readme.md",
        path: "/readme.md",
        isDirectory: false,
        size: 30,
        modified: 1700000000,
        created: 1690000000,
        accessed: 1710000000,
        readonly: false,
      },
      {
        name: "clip.mp3",
        path: "/clip.mp3",
        isDirectory: false,
        size: 40,
        modified: 1700000100,
        created: 1690000100,
        accessed: 1710000100,
        readonly: false,
      },
      {
        name: "notes.txt",
        path: "/notes.txt",
        isDirectory: false,
        size: 10,
        modified: 1700000200,
        created: 1690000200,
        accessed: 1710000200,
        readonly: false,
      },
    ];

    const invoke = async (cmd: string, args?: any) => {
      if (cmd === "list_directory") {
        return { path: args?.path ?? "/", entries: files };
      }
      if (cmd === "read_file_preview") {
        const path = args?.path as string;
        if ((window as any).__holdPath === path) {
          return new Promise((resolve) => {
            (window as any).__releasePreview = () => resolve({ kind: "text", content: "stale content" });
          });
        }
        if ((window as any).__missingPath === path) throw new Error("No such file or directory");
        if ((window as any).__largePath === path) {
          return { kind: "unsupported", reason: "Image is too large to preview." };
        }
        if (path.endsWith("readme.md")) {
          return {
            kind: "markdown",
            content: "# Hello\n\nSome **bold** text.",
            truncated: false,
          };
        }
        if (path.endsWith("clip.mp3")) {
          return {
            kind: "media",
            dataUrl: "data:audio/mpeg;base64,AAAA",
            mediaKind: "audio",
          };
        }
        return { kind: "text", content: "plain text body", truncated: false };
      }
      throw new Error(`Unsupported invoke command: ${cmd}`);
    };

    (window as any).__TAURI_INTERNALS__ = { invoke };
  });
}

test.beforeEach(async ({ page }) => {
  await installMockTauri(page);
  await page.goto("/");
  await expect(page.locator("tbody [data-file-entry]")).toHaveCount(3);
});

test("Review selection steps independently of pinned Preview and restores the opener", async ({ page }) => {
  await page.locator('.activity-btn[aria-label="Preview"]').click();
  const rows = page.locator("tbody [data-file-entry]");
  await rows.first().click();
  await rows.last().click({ modifiers: ["Shift"] });
  const pinned = page.locator(".preview-panel .preview-markdown");
  await expect(pinned).toBeVisible();
  const opener = page.getByRole("toolbar", { name: "Main toolbar" })
    .getByRole("button", { name: "Review selection" });
  await opener.click();
  const review = page.getByRole("dialog", { name: "Review selection" });
  await expect(review).toContainText("1 of 3");
  await expect(review.locator("audio")).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await expect(review).toContainText("plain text body");
  await review.getByRole("button", { name: "Next" }).click();
  await expect(review.locator("h1")).toHaveText("Hello");
  await page.keyboard.press("ArrowLeft");
  await expect(review).toContainText("2 of 3");
  await page.keyboard.press("Escape");
  await expect(review).toBeHidden();
  await expect(opener).toBeFocused();
  await expect(page.locator('tbody [aria-selected="true"]')).toHaveCount(3);
  await expect(pinned).toBeVisible();
});

test("Review selection drops late content and contains missing and oversized failures", async ({ page }) => {
  await page.evaluate(() => {
    (window as any).__holdPath = "/clip.mp3";
    (window as any).__missingPath = "/notes.txt";
    (window as any).__largePath = "/readme.md";
  });
  await page.locator("tbody [data-file-entry]").first().click();
  await page.keyboard.press("Control+a");
  await page.keyboard.press("Control+Shift+p");
  await page.locator(".command-palette-input").fill(">Review selection");
  await page.keyboard.press("Enter");
  const review = page.getByRole("dialog", { name: "Review selection" });
  await expect.poll(() => page.evaluate(() => typeof (window as any).__releasePreview)).toBe("function");
  await page.keyboard.press("ArrowRight");
  await expect(review).toContainText("missing");
  await page.keyboard.press("ArrowRight");
  await expect(review).toContainText("too large");
  await page.evaluate(() => (window as any).__releasePreview());
  await expect(review).not.toContainText("stale content");
  await page.keyboard.press("Escape");
  await expect(page.locator(".file-list-container")).toBeFocused();
});

test("Preview panel renders markdown as HTML", async ({ page }) => {
  await page.locator('.activity-btn[aria-label="Preview"]').click();
  await page
    .locator("tbody [data-file-entry]")
    .filter({ hasText: "readme.md" })
    .click();

  const preview = page.locator(".preview-panel");
  await expect(preview.locator(".preview-markdown h1")).toHaveText("Hello");
  await expect(preview.locator(".preview-markdown strong")).toHaveText(
    "bold",
  );
});

test("Preview panel plays audio media", async ({ page }) => {
  await page.locator('.activity-btn[aria-label="Preview"]').click();
  await page
    .locator("tbody [data-file-entry]")
    .filter({ hasText: "clip.mp3" })
    .click();

  const preview = page.locator(".preview-panel");
  await expect(preview.locator("audio.preview-audio")).toBeVisible();
  await expect(preview.locator("audio.preview-audio")).toHaveAttribute(
    "src",
    "data:audio/mpeg;base64,AAAA",
  );
});

test("Copy Path context menu offers absolute/relative/name variants", async ({
  page,
}) => {
  await page.evaluate(() => {
    (window as any).__copiedText = null;
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (text: string) => {
          (window as any).__copiedText = text;
        },
      },
      configurable: true,
    });
  });

  const row = page
    .locator("tbody [data-file-entry]")
    .filter({ hasText: "notes.txt" });

  // "Copy as Name" is unambiguous regardless of the pane's current root
  // path, so it's the most robust variant to assert on in this
  // self-contained mock (which never establishes a real navigated root).
  await row.dispatchEvent("contextmenu", {
    button: 2,
    clientX: 200,
    clientY: 200,
  });
  await page
    .locator(".tree-context-menu:visible [role='menuitem']", {
      hasText: "Copy as Name",
    })
    .click({ force: true });
  expect(await page.evaluate(() => (window as any).__copiedText)).toBe(
    "notes.txt",
  );

  // "Copy Path" (absolute) always returns the entry's full path.
  await row.dispatchEvent("contextmenu", {
    button: 2,
    clientX: 200,
    clientY: 200,
  });
  await page
    .locator(".tree-context-menu:visible [role='menuitem']", {
      hasText: "Copy Path",
    })
    .click({ force: true });
  expect(await page.evaluate(() => (window as any).__copiedText)).toBe(
    "/notes.txt",
  );
});

test("Edit menu Copy Path uses the current selection", async ({ page }) => {
  await page.evaluate(() => {
    (window as any).__copiedText = null;
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (text: string) => {
          (window as any).__copiedText = text;
        },
      },
      configurable: true,
    });
  });

  await page
    .locator("tbody [data-file-entry]")
    .filter({ hasText: "notes.txt" })
    .click();

  await page.getByRole("button", { name: "Edit", exact: true }).click();
  const menu = page.locator('.dropdown-menu[aria-label="Edit menu"]');
  await expect(menu).toBeVisible();
  await menu.getByRole("menuitem", { name: /^Copy Path/ }).click();

  const copied = await page.evaluate(() => (window as any).__copiedText);
  expect(copied).toBe("/notes.txt");
});
