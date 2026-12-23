import {
  For,
  Show,
  createEffect,
  createMemo,
  createSignal,
  onCleanup,
  onMount,
  type JSX,
} from "solid-js";
import { Portal } from "solid-js/web";
import { commandRegistry } from "../state/commandRegistry";
import { focusedSelectedEntries } from "../state/focusedPaneSelection";
import { folderComparisonStore } from "../state/folderComparisonStore";
import { fileComparisonStore, fullComparison, visualCompareEnabled } from "../state/fileComparisonStore";
import { comparisonTitle, markedName, primaryComparison } from "../state/comparisonCommands";
import {
  comparisonActions, comparisonActionIds, visibleComparisonActions, type ComparisonAction,
} from "../utils/comparisonActions";
import { keybindingService } from "../state/keybindingService";
import { libraryPanel } from "../state/libraryPanel";
import { paneCommandHandlers } from "../state/paneCommandHandlers";
import { settingsDialogState } from "../state/settingsDialogState";
import { settingsStore } from "../state/settingsStore";
import { usesSplitVariables, type MainToolbarItem } from "../utils/mainToolbarConfigHelpers";
import { paneStore } from "../state/paneStore";
import { commandCenterLabel } from "../utils/commandCenterHelpers";
import { parseLibraryVirtualPath, VIRTUAL_TRASH_PATH } from "../utils/virtualLocations";
import { executableForCurrentPlatform, executeToolbarExecutable } from "../utils/toolbarExecutableActions";
import { toolbarLuaCommandId } from "../utils/toolbarLuaActions";
import { vscodeNeedsApproval } from "../utils/developerTools";
import { MainToolbarButtonDialog } from "./MainToolbarButtonDialog";
import { MainToolbarMenu } from "./MainToolbarMenu";
import { ProductIcon, ToolbarIcon } from "./ProductIcon";
import { SplitViewControl } from "./SplitViewControl";
import { NewLibraryDialog } from "./views/LibraryActions";

const TOOLBAR_GAP = 4;
const TOOLBAR_HORIZONTAL_PADDING = 16;
const OVERFLOW_BUTTON_WIDTH = 26;
const ROUTE_MIN_WIDTH = 200;

function comparisonMenu(): MainToolbarItem[] {
  const items: MainToolbarItem[] = visibleComparisonActions(comparisonActionIds, visualCompareEnabled()).map(id => {
    const item = comparisonActions[id];
    return {
      id, kind: "button", enabled: true, icon: item.icon,
      label: id === "marked" ? comparisonTitle(id) : item.label,
      action: { kind: "tychoCommand", commandId: item.command },
    };
  });
  if (markedName()) items.push({
    id: "clearMark", kind: "button", label: "Clear Comparison Mark", icon: "close", enabled: true,
    action: { kind: "tychoCommand", commandId: "compare.clearMark" },
  });
  if (fileComparisonStore.detached()) items.unshift(
    { id: "dockComparison", kind: "button", label: "Dock Back", icon: "layout", enabled: true,
      action: { kind: "tychoCommand", commandId: "compare.dock" } },
    { id: "windowSeparator", kind: "separator" },
  );
  if (fileComparisonStore.detached() || fullComparison()) items.unshift({
    id: "showComparison", kind: "button", label: "Show Workbench", icon: "multiple-windows", enabled: true,
    action: { kind: "tychoCommand", commandId: "compare.show" },
  });
  items.push({ id: "compareSeparator", kind: "separator" }, {
    id: "customizeCompare", kind: "button", label: "Customize Compare…", icon: "gear", enabled: true,
    action: { kind: "tychoCommand", commandId: "compare.customize" },
  });
  return items;
}

interface MainToolbarProps {
  compact?: boolean;
}

function folderLabel(path: string) {
  if (path === VIRTUAL_TRASH_PATH) return "Trash";
  const id = parseLibraryVirtualPath(path);
  if (id) return libraryPanel.targets().find((library) => library.id === id)?.label ?? "Library";
  return commandCenterLabel(path).name;
}

function TransferDirection(): JSX.Element {
  const source = () => paneCommandHandlers.handlers()?.focusedDirectory() ?? "";
  const destination = () => paneCommandHandlers.handlers()?.transferDestination() ?? "";
  const reverse = () => paneStore.state.focusedPane === "secondary";
  const direction = () => paneStore.state.orientation === "horizontal"
    ? reverse() ? "up" : "down"
    : reverse() ? "left" : "right";
  const count = createMemo(() => {
    // Commander commands may act on the cursor even when nothing is marked.
    if (keybindingService.preset().cursorModel === "mark") {
      return `${focusedSelectedEntries().length} marked`;
    }
    return `${paneCommandHandlers.handlers()?.selectedPaths().length ?? 0} selected`;
  });
  return (
    <div
      role="group"
      aria-label="Transfer direction"
      aria-description={`From ${source()} to ${destination()}`}
      class="main-toolbar-route"
      data-direction={direction()}
      style={{ "min-width": `${ROUTE_MIN_WIDTH}px` }}
    >
      <strong title={source()}>{folderLabel(source())}</strong>
      <span class="main-toolbar-count">{count()}</span>
      <ProductIcon icon={`arrow-${direction()}`} size={14} />
      <span class="main-toolbar-target" title={destination()}>{folderLabel(destination())}</span>
    </div>
  );
}

function itemTitle(item: MainToolbarItem): string {
  if (
    item.kind !== "button" ||
    (item.action.kind !== "tychoCommand" && item.action.kind !== "pluginCommand")
  ) {
    return item.kind === "separator" ? "" : item.label;
  }
  const command = commandRegistry.get(item.action.commandId);
  if (!command) return `${item.label}: Command is unavailable.`;
  if (command.when && !command.when()) {
    return `${item.label}: Command is unavailable in the current context.`;
  }
  return command.keybinding
    ? `${item.label} (${command.keybinding})`
    : item.label;
}

function isCommandVisible(item: MainToolbarItem): boolean {
  if (item.kind !== "button" || item.action.kind !== "tychoCommand") return true;
  return commandRegistry.get(item.action.commandId)?.visible?.() ?? true;
}

/** A pending one-time step the button should flag with a dot (Alpha UX render 02). */
function attentionReason(item: MainToolbarItem): string | undefined {
  if (item.kind !== "button" || item.action.kind !== "tychoCommand") return undefined;
  return item.action.commandId === "developer.openInVSCode" && vscodeNeedsApproval()
    ? "Needs one-time approval before it opens VS Code."
    : undefined;
}

function buttonDisabledReason(
  item: Extract<MainToolbarItem, { kind: "button" }>,
): string | undefined {
  if (item.action.kind === "executable") {
    if (!executableForCurrentPlatform(item.action.executables)) {
      return "No executable is configured for this platform.";
    }
    return usesSplitVariables(item.action) && paneStore.state.orientation === "single"
      ? "Uses two-pane variables; available in split view."
      : undefined;
  }
  const command = commandRegistry.get(item.action.commandId);
  if (!command) {
    return item.action.kind === "pluginCommand"
      ? "Plugin command is unavailable until its provider is loaded."
      : "Command is unavailable.";
  }
  if (command.when && !command.when()) {
    return "Command is unavailable in the current context.";
  }
  return undefined;
}

export function MainToolbar(props: MainToolbarProps): JSX.Element {
  const [customizing, setCustomizing] = createSignal(false);
  const [editingButton, setEditingButton] = createSignal<Extract<MainToolbarItem, { kind: "button" }> | null>(null);
  const [newButtonId, setNewButtonId] = createSignal<string | null>(null);
  const [newLibraryPaths, setNewLibraryPaths] = createSignal<string[]>();
  const [contextMenuPosition, setContextMenuPosition] = createSignal<{
    x: number;
    y: number;
  } | null>(null);
  const [openMenuId, setOpenMenuId] = createSignal<string | null>(null);
  const [inlineCount, setInlineCount] = createSignal(Number.POSITIVE_INFINITY);
  const [width, setWidth] = createSignal(0);
  let toolbarRef: HTMLDivElement | undefined;
  let measureRef: HTMLDivElement | undefined;
  let actionsRef: HTMLDivElement | undefined;
  const triggerRefs = new Map<string, HTMLButtonElement>();

  const configuredItems = createMemo(() =>
    settingsStore.state.mainToolbarConfig.enabled
      ? settingsStore.state.mainToolbarConfig.items.filter(
          (item) =>
            item.kind === "separator" ||
            (item.enabled && isCommandVisible(item)),
        )
      : [],
  );
  const inlineItems = createMemo(() =>
    configuredItems().slice(0, inlineCount()),
  );
  const comparing = () => folderComparisonStore.result() !== null;
  const showComparison = () => !props.compact && (width() >= 900 || comparing());
  const overflowItems = createMemo(() => {
    const items = configuredItems().slice(inlineCount());
    if (!props.compact && !showComparison()) {
      items.push({
        id: "__compare", kind: "menu", label: "Comparison options", icon: "git-compare",
        enabled: !customizing() && !folderComparisonStore.running(), children: comparisonMenu(),
      });
    }
    return items;
  });
  const activeMenuItem = createMemo(() => {
    const id = openMenuId();
    if (!id || id === "__overflow") return null;
    const item = configuredItems().find((candidate) => candidate.id === id);
    return item?.kind === "menu" ? item : null;
  });
  const activeMenuItems = createMemo(() => {
    if (openMenuId() === "__compare") return comparisonMenu();
    return openMenuId() === "__overflow" ? overflowItems() : (activeMenuItem()?.children ?? []);
  });
  const activeMenuAnchor = () => {
    const id = openMenuId();
    return id ? triggerRefs.get(id) : undefined;
  };
  const displayMode = () =>
    settingsStore.state.mainToolbarConfig.displayMode;
  const canReview = () => commandRegistry.get("file.reviewSelection")?.when?.() ?? false;
  const collect = () => {
    const paths = libraryPanel.selectionPaths();
    const target = libraryPanel.target();
    if (target) libraryPanel.add(target, paths);
    else setNewLibraryPaths(paths);
  };
  const showRoute = () => !props.compact && width() >= 1100 && paneStore.state.orientation !== "single";
  const primary = createMemo(primaryComparison);
  const groupMode = () => settingsStore.state.comparison.layout === "group" && width() >= 1000;
  const comparisonPins = createMemo(() => {
    const pins = visibleComparisonActions(settingsStore.state.comparison.pins, visualCompareEnabled());
    if (comparing() && !pins.includes("folders")) pins.unshift("folders");
    const count = Math.max(3, Math.floor((width() - 850) / 40));
    // Never overflow the Exit action, even if Folders was pinned last.
    if (comparing() && pins.indexOf("folders") >= count) pins.splice(count - 1, 0, "folders");
    return pins.slice(0, count);
  });
  const pinLabels = () => settingsStore.state.comparison.labels && width() >= 1100 + comparisonPins().length * 75;
  const comparisonButton = (action: () => ComparisonAction | "exit", pinned: boolean) => {
    const id = () => comparing() && action() === "folders" ? "exit" : action();
    const item = () => {
      const key = id();
      return key === "exit"
        ? { command: "panes.exitComparison", label: "Exit comparison", short: "Exit", icon: "close" as const }
        : comparisonActions[key];
    };
    const title = () => {
      const key = id();
      return key === "exit" ? item().label : comparisonTitle(key);
    };
    return (
      <button type="button" class="main-toolbar-btn main-toolbar-action"
        classList={{ "is-comparing": id() === "exit", "is-compare-default": pinned && id() === primary() }}
        aria-label={item().label} title={title()}
        disabled={customizing() || (id() !== "exit" && folderComparisonStore.running()) ||
          !(commandRegistry.get(item().command)?.when?.() ?? false)}
        onClick={() => commandRegistry.execute(pinned ? item().command : "compare.default")}>
        <ProductIcon icon={item().icon} />
        <Show when={!pinned || pinLabels() || id() === "exit"}>
          {pinned ? item().short : id() === "folders" ? "Compare" : item().label}
        </Show>
      </button>
    );
  };
  const showLabels = () =>
    !props.compact && displayMode() === "iconAndLabel";

  const freshButtonId = () => {
    const ids = new Set<string>();
    const collect = (items: MainToolbarItem[]) => {
      for (const item of items) {
        ids.add(item.id);
        if (item.kind === "menu") collect(item.children);
      }
    };
    collect(settingsStore.state.mainToolbarConfig.items);
    let suffix = 1;
    let id = "custom.button";
    while (ids.has(id) || !toolbarLuaCommandId(id)) id = `custom.button.${++suffix}`;
    return id;
  };

  const closeMenu = (restoreFocus: boolean) => {
    const anchor = activeMenuAnchor();
    setOpenMenuId(null);
    if (restoreFocus) anchor?.focus({ preventScroll: true });
  };

  const updateOverflow = () => {
    const availableWidth = toolbarRef?.clientWidth ?? 0;
    setWidth(availableWidth);
    if (!showComparison() && openMenuId() === "__compare") closeMenu(false);
    const reserved = (actionsRef?.offsetWidth ?? 0) + TOOLBAR_GAP +
      (showRoute() ? ROUTE_MIN_WIDTH + TOOLBAR_GAP : 0);
    const itemWidthBudget = Math.max(0, availableWidth - reserved);
    const widths = Array.from(measureRef?.children ?? []).map(
      (element) => (element as HTMLElement).offsetWidth + (element.classList.contains("main-toolbar-separator") ? 6 : 0),
    );
    if (availableWidth <= 0 || widths.length === 0) return;

    const allWidth =
      widths.reduce((total, width) => total + width, 0) +
      Math.max(0, widths.length - 1) * TOOLBAR_GAP +
      TOOLBAR_HORIZONTAL_PADDING;
    if (allWidth <= itemWidthBudget && (props.compact || showComparison())) {
      setInlineCount(widths.length);
      return;
    }

    const budget = Math.max(
      0,
      itemWidthBudget -
        TOOLBAR_HORIZONTAL_PADDING -
        OVERFLOW_BUTTON_WIDTH -
        TOOLBAR_GAP,
    );
    let used = 0;
    let count = 0;
    for (const width of widths) {
      const next = used + (count > 0 ? TOOLBAR_GAP : 0) + width;
      if (next > budget) break;
      used = next;
      count += 1;
    }
    setInlineCount(count);
    if (
      openMenuId() &&
      openMenuId() !== "__overflow" &&
      openMenuId() !== "__compare" &&
      !configuredItems().slice(0, count).some((item) => item.id === openMenuId())
    ) {
      setOpenMenuId(null);
    }
  };

  createEffect(() => {
    configuredItems();
    displayMode();
    props.compact;
    showRoute();
    requestAnimationFrame(updateOverflow);
  });

  onMount(() => {
    const resizeObserver = new ResizeObserver(updateOverflow);
    if (toolbarRef) resizeObserver.observe(toolbarRef);
    if (measureRef) resizeObserver.observe(measureRef);
    if (actionsRef) resizeObserver.observe(actionsRef);
    updateOverflow();
    onCleanup(() => resizeObserver.disconnect());
  });

  const executeButton = (
    item: Extract<MainToolbarItem, { kind: "button" }>,
    event?: MouseEvent,
  ) => {
    if (item.action.kind === "tychoCommand" || item.action.kind === "pluginCommand") {
      commandRegistry.execute(item.action.commandId, {
        modifierKeys: [
          event?.ctrlKey ? "control" : null,
          event?.altKey ? "alt" : null,
          event?.shiftKey ? "shift" : null,
          event?.metaKey ? "meta" : null,
        ].filter((key): key is "control" | "alt" | "shift" | "meta" => Boolean(key)),
      });
    } else if (item.action.kind === "executable") {
      void executeToolbarExecutable(item, settingsStore.state.mainToolbarConfig, event);
    }
  };

  const handleToolbarKeyDown = (event: KeyboardEvent) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) {
      return;
    }
    const buttons = Array.from(
      toolbarRef?.querySelectorAll<HTMLButtonElement>(".main-toolbar-btn:not(:disabled)") ?? [],
    );
    if (buttons.length === 0) return;
    const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
    let next = current;
    if (event.key === "Home") next = 0;
    else if (event.key === "End") next = buttons.length - 1;
    else if (event.key === "ArrowRight") next = (current + 1 + buttons.length) % buttons.length;
    else next = (current - 1 + buttons.length) % buttons.length;
    event.preventDefault();
    buttons[next].focus({ preventScroll: true });
  };

  const renderItem = (
    item: MainToolbarItem,
    measuring = false,
  ): JSX.Element => {
    if (item.kind === "separator") {
      return (
        <div
          class="main-toolbar-separator"
          role={measuring ? undefined : "separator"}
        />
      );
    }
    const isMenu = item.kind === "menu";
    const disabledReason = () =>
      item.kind === "button" ? buttonDisabledReason(item) : undefined;
    const attention = () => (measuring ? undefined : attentionReason(item));
    const buttonClass = () => measuring
      ? `main-toolbar-measure-btn${showLabels() ? " main-toolbar-measure-btn-with-label" : ""}`
      : `main-toolbar-btn${isMenu ? " main-toolbar-menu-trigger" : ""}${showLabels() ? " main-toolbar-btn-with-label" : ""}`;
    const title = () => {
      if (disabledReason()) return `${item.label}: ${disabledReason()}`;
      return attention() ? `${itemTitle(item)}: ${attention()}` : itemTitle(item);
    };
    return (
      <button
        type="button"
        class={buttonClass()}
        title={title()}
        aria-label={item.label}
        aria-description={disabledReason() ?? attention()}
        aria-haspopup={isMenu ? "menu" : undefined}
        aria-expanded={isMenu ? openMenuId() === item.id : undefined}
        disabled={Boolean(disabledReason()) && !customizing()}
        tabIndex={measuring ? -1 : undefined}
        data-toolbar-item-id={measuring ? undefined : item.id}
        onContextMenu={
          measuring
            ? undefined
            : (event) => {
                if (!customizing() || item.kind !== "button") return;
                event.preventDefault();
                event.stopPropagation();
                setContextMenuPosition(null);
                setEditingButton(item);
              }
        }
        onClick={
          measuring
            ? undefined
            : (event) => {
                if (customizing()) {
                  event.preventDefault();
                  return;
                }
                if (item.kind === "menu") {
                  setOpenMenuId((current) =>
                    current === item.id ? null : item.id,
                  );
                } else {
                  executeButton(item, event);
                }
              }
        }
        ref={
          measuring
            ? undefined
            : (element) => triggerRefs.set(item.id, element)
        }
      >
        <Show when={item.icon}>
          <ToolbarIcon icon={item.icon} />
        </Show>
        <Show when={showLabels() || !item.icon}>
          <span class="main-toolbar-btn-label">{item.label}</span>
        </Show>
        <Show when={isMenu}>
          <ProductIcon icon="chevron-down" />
        </Show>
        <Show when={attention()}>
          <span class="main-toolbar-btn-attention" aria-hidden="true" />
        </Show>
      </button>
    );
  };

  const hideToolbar = () => {
    settingsStore.setMainToolbarEnabled(false);
    setContextMenuPosition(null);
  };

  const customizeToolbar = () => {
    setContextMenuPosition(null);
    setCustomizing(true);
  };

  const openToolbarSettings = () => {
    setContextMenuPosition(null);
    settingsDialogState.open("mainToolbar");
  };

  const createLuaButton = () => {
    const id = freshButtonId();
    const item: Extract<MainToolbarItem, { kind: "button" }> = {
      kind: "button",
      id,
      label: "New action",
      icon: "tools",
      enabled: true,
      action: { kind: "pluginCommand", commandId: toolbarLuaCommandId(id)! },
    };
    settingsStore.addMainToolbarItem(null, item);
    setNewButtonId(id);
    setEditingButton(item);
    setContextMenuPosition(null);
  };

  return (
    <Show when={settingsStore.state.mainToolbarConfig.enabled}>
      <div
        ref={toolbarRef}
        class="main-toolbar"
        classList={{
          "is-customizing": customizing(),
          "is-compact": Boolean(props.compact),
        }}
        role="toolbar"
        aria-label="Main toolbar"
        onContextMenu={(event) => {
          event.preventDefault();
          closeMenu(false);
          setContextMenuPosition({ x: event.clientX, y: event.clientY });
        }}
        onKeyDown={handleToolbarKeyDown}
      >
        <For each={inlineItems()}>{(item) => renderItem(item)}</For>
        <Show when={overflowItems().length > 0}>
          <button
            type="button"
            ref={(element) => triggerRefs.set("__overflow", element)}
            class="main-toolbar-btn main-toolbar-menu-trigger main-toolbar-overflow-btn"
            title={`${overflowItems().length} more toolbar items`}
            aria-label="More toolbar items"
            aria-haspopup="menu"
            aria-expanded={openMenuId() === "__overflow"}
            onClick={() =>
              setOpenMenuId((current) =>
                current === "__overflow" ? null : "__overflow",
              )
            }
          >
            <ProductIcon icon="ellipsis" />
          </button>
        </Show>
        <Show when={showRoute()}><TransferDirection /></Show>
        <div ref={actionsRef} class="main-toolbar-actions">
          <button
            type="button"
            class="main-toolbar-btn main-toolbar-action"
            aria-label="Review selection"
            title={canReview() ? "Review selection" : "Review selection: Select an item first."}
            disabled={!canReview() || customizing()}
            onClick={() => commandRegistry.execute("file.reviewSelection")}
          >
            <ProductIcon icon="eye" />
            <Show when={!props.compact && width() >= 1000}>Review</Show>
          </button>
          <Show when={libraryPanel.showCollect()}>
            <button
              type="button"
              class="main-toolbar-btn main-toolbar-action"
              aria-label="Collect"
              title={libraryPanel.target() ? `Add selection to ${libraryPanel.name()}` : "Create a Library from selection"}
              disabled={customizing() || libraryPanel.selectionPaths().length === 0}
              onClick={collect}
            >
              <ProductIcon icon="add" />
              <Show when={!props.compact}>Collect</Show>
            </button>
          </Show>
          <Show when={showComparison()}>
            <Show when={groupMode()} fallback={comparisonButton(primary, false)}>
              <For each={comparisonPins()}>{id => comparisonButton(() => id, true)}</For>
            </Show>
            <button type="button"
              ref={element => triggerRefs.set("__compare", element)}
              class="main-toolbar-btn main-toolbar-menu-trigger"
              title={markedName() ? `Comparison options · Marked: ${markedName()}` : "Comparison options"}
              aria-label="Comparison options"
              aria-haspopup="menu" aria-expanded={openMenuId() === "__compare"}
              disabled={customizing() || folderComparisonStore.running()}
              onClick={() => setOpenMenuId(current => current === "__compare" ? null : "__compare")}>
              <ProductIcon icon="chevron-down" />
            </button>
          </Show>
          <Show when={customizing()}>
            <button
              type="button"
              class="main-toolbar-customize-done"
              onClick={() => setCustomizing(false)}
            >
              <ProductIcon icon="check" />
              Done
            </button>
          </Show>
          <SplitViewControl />
        </div>
      </div>
      <Show when={newLibraryPaths()}>
        {(paths) => <NewLibraryDialog paths={paths()} onDismiss={() => setNewLibraryPaths(undefined)} />}
      </Show>
      <Portal>
        <div ref={measureRef} class="main-toolbar-measure" aria-hidden="true">
          <For each={configuredItems()}>{(item) => renderItem(item, true)}</For>
        </div>
      </Portal>
      <Show
        when={
          openMenuId() &&
          activeMenuAnchor()
        }
      >
        <MainToolbarMenu
          items={activeMenuItems()}
          anchor={activeMenuAnchor()!}
          label={
            openMenuId() === "__overflow"
              ? "More toolbar items"
              : openMenuId() === "__compare" ? "Comparison options" : `${activeMenuItem()?.label ?? "Toolbar"} menu`
          }
          onClose={closeMenu}
            onInvokeExecutable={(item, event) => {
              void executeToolbarExecutable(item, settingsStore.state.mainToolbarConfig, event);
              closeMenu(false);
            }}
        />
      </Show>
      <Show when={contextMenuPosition()}>
        {(position) => (
          <div
            class="context-menu-overlay"
            onClick={() => setContextMenuPosition(null)}
            onContextMenu={(event) => event.preventDefault()}
          >
            <div
              class="context-menu main-toolbar-context-menu"
              role="menu"
              aria-label="Main toolbar options"
              style={{ left: `${position().x}px`, top: `${position().y}px` }}
              onClick={(event) => event.stopPropagation()}
            >
              <button
                type="button"
                class="context-menu-item"
                role="menuitem"
                onClick={customizeToolbar}
              >
                {customizing() ? "Customization Active" : "Customize Toolbar"}
              </button>
              <Show when={customizing()}>
                <button
                  type="button"
                  class="context-menu-item"
                  role="menuitem"
                  onClick={createLuaButton}
                >
                  New Lua Button…
                </button>
              </Show>
              <button
                type="button"
                class="context-menu-item"
                role="menuitem"
                onClick={openToolbarSettings}
              >
                Main Toolbar Settings…
              </button>
              <button
                type="button"
                class="context-menu-item"
                role="menuitem"
                onClick={hideToolbar}
              >
                Hide Main Toolbar
              </button>
            </div>
          </div>
        )}
      </Show>
      <Show when={editingButton()}>
        {(item) => (
          <MainToolbarButtonDialog
            item={item()}
            onSaved={() => setNewButtonId(null)}
            onClose={(saved) => {
              if (!saved && newButtonId() === item().id) {
                settingsStore.removeMainToolbarItem(item().id);
              }
              setNewButtonId(null);
              setEditingButton(null);
            }}
          />
        )}
      </Show>
    </Show>
  );
}
