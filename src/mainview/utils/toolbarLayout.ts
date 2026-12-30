import type { ToolbarSurface } from "../../types/tauri.types";
import {
  MAX_MAIN_TOOLBAR_ITEMS,
  MAX_MAIN_TOOLBAR_MENU_DEPTH,
  MAX_PANE_ACTION_BAR_ITEMS,
  type MainToolbarConfig,
  type MainToolbarItem,
} from "./mainToolbarConfigHelpers";
import { workspaceGroup } from "./workspaceToolbarConfigHelpers";

export const surfaces = ["mainToolbar", "workspaceToolbar", "paneActionBar"] as const;
export const titles = {
  mainToolbar: "Main Toolbar",
  workspaceToolbar: "Workspace Toolbar",
  paneActionBar: "Pane Action Bar",
};
export type Layout = Record<ToolbarSurface, MainToolbarConfig>;
export type Location = { surface: ToolbarSurface; id?: string; position?: "before" | "after" | "inside" };
export const limit = (surface: ToolbarSurface) =>
  surface === "mainToolbar" ? MAX_MAIN_TOOLBAR_ITEMS : MAX_PANE_ACTION_BAR_ITEMS;
export function flatten(items: MainToolbarItem[]): MainToolbarItem[] {
  return items.flatMap((item) => (item.kind === "menu" ? [item, ...flatten(item.children)] : [item]));
}
export function findRow(
  items: MainToolbarItem[],
  id: string,
  parent?: string,
): { item: MainToolbarItem; siblings: MainToolbarItem[]; index: number; parent?: string } | undefined {
  for (const [index, item] of items.entries()) {
    if (item.id === id) return { item, siblings: items, index, parent };
    if (item.kind === "menu") {
      const row = findRow(item.children, id, item.id);
      if (row) return row;
    }
  }
}
export function freshId() {
  return `custom.${crypto.randomUUID()}`;
}
export function checkStructure(config: MainToolbarConfig, surface: ToolbarSurface) {
  const ids = new Set<string>();
  let count = 0,
    groups = 0;
  function visit(items: MainToolbarItem[], depth: number) {
    for (const item of items) {
      if (ids.has(item.id)) throw Error(`Duplicate toolbar item: ${item.id}`);
      ids.add(item.id);
      if (workspaceGroup(item)) {
        if (surface !== "workspaceToolbar" || depth !== 0)
          throw Error("Display groups must stay at the top of Workspace.");
        groups++;
      } else count++;
      if (item.kind === "menu") {
        if (depth >= MAX_MAIN_TOOLBAR_MENU_DEPTH) throw Error("Menus cannot exceed three levels.");
        visit(item.children, depth + 1);
      }
    }
  }
  visit(config.items, 0);
  if (surface === "workspaceToolbar" && groups !== 4) throw Error("Workspace needs all four display groups.");
  if (count > limit(surface)) throw Error(`${titles[surface]} holds up to ${limit(surface)} custom items.`);
}

// Work on detached trees so a failed destination cannot remove the source.
export function placeItem(
  layout: Layout,
  source: Location | MainToolbarItem,
  target: Location,
  copy = false,
) {
  const next = { ...layout, [target.surface]: structuredClone(layout[target.surface]) };
  let item: MainToolbarItem;
  if ("kind" in source) item = source;
  else {
    if (source.surface !== target.surface) next[source.surface] = structuredClone(layout[source.surface]);
    const row = findRow(next[source.surface].items, source.id ?? "");
    if (!row) throw Error("The source item no longer exists.");
    item = row.item;
    if (workspaceGroup(item) && (copy || source.surface !== target.surface))
      throw Error("Display groups can only be reordered.");
    if (source.surface === target.surface && flatten([item]).some((child) => child.id === target.id))
      throw Error("Choose a destination outside this item.");
    if (!copy) row.siblings.splice(row.index, 1);
    else item = structuredClone(item);
    const taken = new Set(flatten(next[target.surface].items).map((entry) => entry.id));
    for (const entry of flatten([item])) {
      if (copy || taken.has(entry.id)) entry.id = freshId();
    }
  }
  const items = next[target.surface].items;
  const dest = target.id && findRow(items, target.id);
  if (target.id && !dest) throw Error("The destination no longer exists.");
  if (!dest) items.push(item);
  else if (target.position === "inside") {
    if (dest.item.kind !== "menu") throw Error("Only menus can contain items.");
    dest.item.children.push(item);
  } else dest.siblings.splice(dest.index + (target.position === "before" ? 0 : 1), 0, item);
  checkStructure(next[target.surface], target.surface);
  return { next, id: item.id };
}
