import { expect, test, type Page } from "@playwright/test";

/**
 * Drag assists: the two behaviours that make a long file list usable while a
 * drag is already in flight.
 *
 * 1. Edge auto-scroll — holding the pointer near the top or bottom of the list
 *    scrolls it, so a destination below the fold is reachable without dropping
 *    the files somewhere else first.
 * 2. Spring-loaded folders — resting the pointer on a folder opens it, so a
 *    nested destination is reachable in a single gesture.
 *
 * Both run off Tycho's own pointer-based drag (not HTML5 drag and drop), which
 * is why these drive raw mouse moves instead of `dragTo`.
 */

type FsEntry = {
  name: string;
  isDirectory: boolean;
  size: number;
  modified: number;
};

/** Enough rows that the list is guaranteed to overflow its scroller. */
const FILE_COUNT = 120;

async function installMockTauri(page: Page) {
  await page.addInitScript((fileCount: number) => {
    const fs = new Map<string, FsEntry[]>();

    const normalize = (path: string) =>
      path.replace(/\\/g, "/").replace(/\/+$/, "") || "/";
    const join = (dir: string, name: string) => {
      const base = normalize(dir);
      return base === "/" ? `/${name}` : `${base}/${name}`;
    };
    const leafOf = (path: string) => {
      const p = normalize(path);
      return p.slice(p.lastIndexOf("/") + 1);
    };

    const files: FsEntry[] = Array.from({ length: fileCount }, (_, i) => ({
      name: `file-${String(i).padStart(3, "0")}.txt`,
      isDirectory: false,
      size: 10 + i,
      modified: 1000 + i,
    }));

    fs.set("/", [
      { name: "archive", isDirectory: true, size: 0, modified: 1 },
      { name: "docs", isDirectory: true, size: 0, modified: 2 },
      ...files,
    ]);
    fs.set("/archive", []);
    fs.set("/docs", [
      { name: "readme.md", isDirectory: false, size: 20, modified: 3 },
    ]);

    const buildDirTree = (path: string): unknown => {
      const p = normalize(path);
      return {
        name: p === "/" ? "root" : leafOf(p),
        path: p,
        isDirectory: true,
        children: (fs.get(p) ?? [])
          .filter((e) => e.isDirectory)
          .map((e) => buildDirTree(join(p, e.name))),
      };
    };

    const invoke = async (cmd: string, args?: any) => {
      if (cmd === "inspect_toolbar_path" && args.path === "/file-000.txt") return "document";
      if (cmd === "read_dir_tree") return buildDirTree(args?.rootPath ?? "/");

      if (cmd === "list_directory") {
        const dir = normalize(args?.path ?? "/");
        const entries = (fs.get(dir) ?? []).map((entry) => ({
          name: entry.name,
          path: join(dir, entry.name),
          isDirectory: entry.isDirectory,
          size: entry.size,
          modified: entry.modified,
        }));
        entries.sort((a, b) =>
          a.isDirectory !== b.isDirectory
            ? Number(b.isDirectory) - Number(a.isDirectory)
            : a.name.localeCompare(b.name),
        );
        return { path: dir, entries };
      }

      throw new Error(`Unsupported invoke command: ${cmd}`);
    };

    (window as any).__TAURI_INTERNALS__ = { invoke };
  }, FILE_COUNT);
}

async function openWorkspace(page: Page) {
  await installMockTauri(page);
  await page.goto("/");
  await expect(page.locator(".workspace-shell")).toBeVisible();
  await expect(
    page.locator('[data-pane="primary"] tbody [data-file-entry]').first(),
  ).toBeVisible();
}

const primaryRow = (page: Page, name: string) =>
  page
    .locator('[data-pane="primary"] tbody [data-file-entry]')
    .filter({ hasText: name })
    .first();

const listScroller = (page: Page) =>
  page.locator('[data-pane="primary"] .file-list-table-wrap').first();

/**
 * Presses the pointer on `name` and moves far enough to clear the 8px drag
 * threshold, leaving the drag live for the caller to steer.
 */
async function beginDrag(page: Page, name: string) {
  const box = await primaryRow(page, name).boundingBox();
  if (!box) throw new Error(`Drag source "${name}" is not visible`);

  await page.mouse.move(box.x + 30, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + 70, box.y + box.height / 2, { steps: 4 });
}

/** Aborts the in-flight drag without dropping anything. */
async function cancelDrag(page: Page) {
  await page.keyboard.press("Escape");
  await page.mouse.up();
}

test("a file drop on a toolbar reviews a document button without moving or opening it",async ({page})=>{
  await openWorkspace(page);
  const target=page.locator(".main-toolbar [data-toolbar-item-id]").first();
  const box=await target.boundingBox();
  if(!box) throw Error("Missing toolbar button");
  await beginDrag(page,"file-000.txt");
  await page.mouse.move(box.x+3,box.y+5,{steps:6});
  await expect(target).toHaveAttribute("data-toolbar-drop","before");
  await page.mouse.up();
  const dialog=page.getByRole("dialog",{name:"Edit Button"});
  await expect(dialog.getByLabel("Document path",{exact:true})).toHaveValue("/file-000.txt");
  await dialog.getByRole("button",{name:"Cancel",exact:true}).click();
  await expect(primaryRow(page,"file-000.txt")).toBeVisible();
  await expect(page.locator(".main-toolbar").getByRole("button",{name:"file-000.txt"})).toHaveCount(0);
});

test("dragging to the bottom edge scrolls the file list", async ({ page }) => {
  await openWorkspace(page);

  const scroller = listScroller(page);
  const box = await scroller.boundingBox();
  if (!box) throw new Error("File list scroller is not visible");

  expect(await scroller.evaluate((el) => el.scrollTop)).toBe(0);

  await beginDrag(page, "file-000.txt");

  // Park the pointer just inside the scroller's bottom edge. Staying inside
  // matters twice over: a couple of pixels further down is the window edge,
  // which hands the drag off to the OS instead of scrolling.
  await page.mouse.move(box.x + box.width / 2, box.y + box.height - 6, {
    steps: 6,
  });

  await expect
    .poll(() => scroller.evaluate((el) => el.scrollTop), { timeout: 3000 })
    .toBeGreaterThan(0);

  const scrolledDown = await scroller.evaluate((el) => el.scrollTop);

  // ...and back up again from the top edge.
  await page.mouse.move(box.x + box.width / 2, box.y + 6, { steps: 6 });

  await expect
    .poll(() => scroller.evaluate((el) => el.scrollTop), { timeout: 3000 })
    .toBeLessThan(scrolledDown);

  await cancelDrag(page);
});

test("the list holds still when the drag stays clear of the edges", async ({
  page,
}) => {
  await openWorkspace(page);

  const scroller = listScroller(page);
  const box = await scroller.boundingBox();
  if (!box) throw new Error("File list scroller is not visible");

  await beginDrag(page, "file-000.txt");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, {
    steps: 6,
  });
  await page.waitForTimeout(500);

  expect(await scroller.evaluate((el) => el.scrollTop)).toBe(0);

  await cancelDrag(page);
});

test("resting a drag on a folder springs it open", async ({ page }) => {
  await openWorkspace(page);

  const pane = page.locator('[data-pane="primary"]');
  await expect(pane).toHaveAttribute("data-file-pane-root", "/");

  await beginDrag(page, "file-000.txt");

  const folder = await primaryRow(page, "docs").boundingBox();
  if (!folder) throw new Error('Folder row "docs" is not visible');
  await page.mouse.move(folder.x + folder.width / 2, folder.y + folder.height / 2, {
    steps: 6,
  });

  // The dwell timer is 700ms; give it room without asserting on exact timing.
  await expect(pane).toHaveAttribute("data-file-pane-root", "/docs", {
    timeout: 3000,
  });
  await expect(primaryRow(page, "readme.md")).toBeVisible();

  await cancelDrag(page);
});

test("passing over a folder without pausing does not open it", async ({
  page,
}) => {
  await openWorkspace(page);

  const pane = page.locator('[data-pane="primary"]');
  await beginDrag(page, "file-000.txt");

  const folder = await primaryRow(page, "docs").boundingBox();
  const other = await primaryRow(page, "archive").boundingBox();
  if (!folder || !other) throw new Error("Folder rows are not visible");

  // Sweep across `docs` and settle on `archive` well before the dwell time.
  await page.mouse.move(folder.x + folder.width / 2, folder.y + folder.height / 2);
  await page.mouse.move(other.x + other.width / 2, other.y + other.height / 2);

  await expect(pane).toHaveAttribute("data-file-pane-root", "/");

  await cancelDrag(page);
});
