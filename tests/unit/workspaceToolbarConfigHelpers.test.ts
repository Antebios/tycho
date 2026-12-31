import { describe, expect, it } from "vitest";
import {
  createDefaultWorkspaceToolbarConfig,
  normalizeWorkspaceToolbarConfig,
  toggleWorkspaceToolbarGroup,
  visibleWorkspaceToolbarGroups,
  WORKSPACE_TOOLBAR_GROUPS,
  workspaceLayout, saveWorkspaceLayout,
} from "../../src/mainview/utils/workspaceToolbarConfigHelpers";
import { createDefaultMainToolbarConfig, createDefaultPaneActionBarConfig, type MainToolbarItem } from "../../src/mainview/utils/mainToolbarConfigHelpers";
import { exportButton, importButton, placeItem } from "../../src/mainview/utils/toolbarLayout";

describe("toolbar transfers",()=>{
  const layout = () => ({
    mainToolbar:createDefaultMainToolbarConfig(),paneActionBar:createDefaultPaneActionBarConfig(),
    workspaceToolbar:workspaceLayout({enabled:true,hidden:["density"]}),
  });
  it("keeps group order and visibility across mixed workspace round-trips",()=>{
    const bars=layout();
    const {next}=placeItem(bars,{surface:"mainToolbar",id:"command.file.newFile"},
      {surface:"workspaceToolbar",id:"group.density",position:"after"});
    const saved=saveWorkspaceLayout(next.workspaceToolbar);
    expect(workspaceLayout(normalizeWorkspaceToolbarConfig(saved))).toEqual(next.workspaceToolbar);
    expect(saved.hidden).toEqual(["density"]);
    expect(saved.items?.slice(0,2).map(entry=>entry.id)).toEqual(["density","command.file.newFile"]);
    expect(()=>placeItem(bars,{surface:"workspaceToolbar",id:"group.density"},{surface:"mainToolbar"})).toThrow(/Display groups/);
  });
  it("keeps gesture and linked-script metadata portable without reusing local identities",()=>{
    const bars = layout();
    const button = {
      kind:"button" as const, id:"old", enabled:true, label:"Portable", icon:"tools", displayMode:"textOnly" as const,
      shortcut:"Ctrl+Shift+K", tooltip:"Review this program",
      action:{kind:"executable" as const, executables:{linux:"/usr/bin/tool"},arguments:["${selectedPaths}"],workingDirectory:null},
      bindings:[{slot:"middle",action:{kind:"pluginCommand" as const, commandId:"personal.toolbar.old"}}],
    };
    const imported = importButton(exportButton(button));
    expect(imported.id).not.toBe(button.id);
    expect({...imported,id:button.id}).toEqual(button);
    expect(()=>importButton(JSON.stringify({schemaVersion:2,button:{...button,approval:true}}))).toThrow();
    bars.mainToolbar.items=[button];
    const {next}=placeItem(bars,{surface:"mainToolbar",id:"old"},{surface:"workspaceToolbar"},true);
    expect(next.workspaceToolbar.items.at(-1)).not.toHaveProperty("shortcut");
    expect(button.shortcut).toBe("Ctrl+Shift+K");
  });
  it("rejects cycles and whole subtrees over capacity without removing the source",()=>{
    const bars=layout();
    const menu:MainToolbarItem={kind:"menu",id:"tools",label:"Tools",icon:null,enabled:true,children:[bars.mainToolbar.items[0]]};
    bars.mainToolbar.items=[menu];
    bars.paneActionBar.items=Array.from({length:63},(_,i)=>({kind:"separator",id:`item.${i}`}));
    const source={surface:"mainToolbar" as const,id:"tools"};
    expect(()=>placeItem(bars,source,{surface:"mainToolbar",id:menu.children[0].id})).toThrow(/outside/);
    expect(()=>placeItem(bars,source,{surface:"paneActionBar"})).toThrow(/64/);
    expect(bars.mainToolbar.items).toEqual([menu]);
    bars.paneActionBar.items.pop();
    const {next}=placeItem(bars,source,{surface:"paneActionBar"},true);
    const copy=next.paneActionBar.items.at(-1);
    expect(copy?.id).not.toBe(menu.id);
    expect(copy?.kind==="menu" && copy.children[0].id).not.toBe(menu.children[0].id);
  });
});

describe("createDefaultWorkspaceToolbarConfig", () => {
  it("defaults to hidden with no hidden groups", () => {
    expect(createDefaultWorkspaceToolbarConfig()).toEqual({
      enabled: false,
      hidden: [],
    });
  });
});

describe("normalizeWorkspaceToolbarConfig", () => {
  it("falls back to defaults for null/undefined/non-object input", () => {
    expect(normalizeWorkspaceToolbarConfig(null)).toEqual(
      createDefaultWorkspaceToolbarConfig(),
    );
    expect(normalizeWorkspaceToolbarConfig(undefined)).toEqual(
      createDefaultWorkspaceToolbarConfig(),
    );
    expect(normalizeWorkspaceToolbarConfig("garbage")).toEqual(
      createDefaultWorkspaceToolbarConfig(),
    );
    expect(normalizeWorkspaceToolbarConfig(["array"])).toEqual(
      createDefaultWorkspaceToolbarConfig(),
    );
  });

  it("preserves a valid enabled flag and hidden group list", () => {
    const result = normalizeWorkspaceToolbarConfig({
      enabled: false,
      hidden: ["density"],
    });
    expect(result).toEqual({ enabled: false, hidden: ["density"] });
  });

  it("drops unknown group ids and de-duplicates the hidden list", () => {
    const result = normalizeWorkspaceToolbarConfig({
      enabled: true,
      hidden: ["density", "density", "not-a-group", 42],
    });
    expect(result).toEqual({ enabled: true, hidden: ["density"] });
  });

  it("falls back to default enabled/hidden when fields are malformed", () => {
    const result = normalizeWorkspaceToolbarConfig({
      enabled: "yes",
      hidden: "not-an-array",
    });
    expect(result).toEqual(createDefaultWorkspaceToolbarConfig());
  });
});

describe("visibleWorkspaceToolbarGroups", () => {
  it("returns every group id when enabled with nothing hidden", () => {
    expect(visibleWorkspaceToolbarGroups({ enabled: true, hidden: [] })).toEqual(
      WORKSPACE_TOOLBAR_GROUPS.map((group) => group.id),
    );
  });

  it("returns an empty list when the toolbar is disabled, regardless of hidden groups", () => {
    expect(
      visibleWorkspaceToolbarGroups({ enabled: false, hidden: [] }),
    ).toEqual([]);
  });

  it("excludes hidden groups while enabled", () => {
    expect(
      visibleWorkspaceToolbarGroups({
        enabled: true,
        hidden: ["controlLayout"],
      }),
    ).toEqual(["controlVisibility", "newTabOrganization", "density"]);
  });
});

describe("toggleWorkspaceToolbarGroup", () => {
  it("hides a currently visible group", () => {
    const result = toggleWorkspaceToolbarGroup(
      createDefaultWorkspaceToolbarConfig(),
      "density",
    );
    expect(result.hidden).toEqual(["density"]);
  });

  it("re-shows a currently hidden group", () => {
    const result = toggleWorkspaceToolbarGroup(
      { enabled: true, hidden: ["density"] },
      "density",
    );
    expect(result.hidden).toEqual([]);
  });
});
