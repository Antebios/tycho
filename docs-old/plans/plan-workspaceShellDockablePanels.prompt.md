# Prompt: Implement Workspace Shell (Dockable Panels)

You are implementing a SolidJS desktop shell for Tycho.

## Objective

Create a simple but extensible top-level container with:

- left panel
- right panel
- top toolbar panel
- bottom panel
- center content area
- far-left VS Code-style activity bar
- bottom status bar

Panels must support:

- visible/hidden toggle
- collapsed/expanded state
- drag-resize
- docking by right-click context menu (left/right/top/bottom)

## Constraints

- Keep implementation minimal and modular.
- Use SolidJS with a dedicated state module (`createStore`).
- Build reusable panel primitives.
- Use CSS Grid for top-level shell arrangement.
- Keep placeholders for panel content (no heavy business logic yet).

## Proposed Files

- `src/mainview/state/panelStore.ts`
- `src/mainview/components/WorkspaceShell.tsx`
- `src/mainview/components/Panel.tsx`
- `src/mainview/components/PanelResizeHandle.tsx`
- `src/mainview/components/ContextMenu.tsx`
- `src/mainview/components/ActivityBar.tsx`
- `src/mainview/components/TopToolbar.tsx`
- `src/mainview/components/StatusBar.tsx`
- Update `src/mainview/App.tsx`
- Update `src/mainview/app.css`

## Behavioral Requirements

1. Right-click panel header opens dock menu.
2. Selecting a dock side repositions panel in shell.
3. Drag handle updates panel size continuously while dragging.
4. Collapse reduces panel to narrow strip.
5. Hide removes panel from layout.
6. Center content remains visible and responsive.

## Visual Target

- VS Code-like dark shell baseline.
- Activity bar on far left.
- Clean header bars for each panel.
- Subtle borders and separators.

## Completion Checklist

- [ ] Panel store created and wired.
- [ ] Workspace shell renders all frame regions.
- [ ] Reusable panel supports collapse/hide.
- [ ] Resize handles implemented.
- [ ] Context menu docking implemented.
- [ ] App entry switched to shell.
- [ ] Basic interaction manually verified.

## Notes for Future Iterations

- Add workspace persistence for panel sizes/docks/visibility.
- Replace placeholders with real explorer/search/git panels.
- Route activity icons to panel modules.
- Integrate plugin registry as panel content providers.
