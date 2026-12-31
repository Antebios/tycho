# Tycho toolbar customization: create once, arrange anywhere

**Scope:** Follow-up to [Configurable Application Toolbar](CUSTOM-APPLICATION-TOOLBAR.md), based on the owner’s workflow choices and revision `a629fb0`.

**Delivery:** The shared editor, v2 contracts, three surfaces, gestures and
drop-to-review workflow are implemented. Headless Chromium covered the
editor, profile persistence, pointer interaction and simulated desktop IPC;
Rust tests covered approval identity and local path classification. The
[native follow-up](../MANUAL-TESTING.md#custom-application-toolbar), existing
Phase 4 evidence and independent macOS gate remain open. The findings below
describe the pre-change baseline.

## Toolbar Completion and UX Polish

**Implementation closed. Native acceptance tracked separately.** The original
scope and the final polish milestone are implemented. The baseline findings
and task breakdown below are retained for traceability.

- Workspace menus render independently of overflow. Validation opens the
  affected inspector even after **Back to items**. The preview measures its
  available space and shows nested menus, disabled actions and overflow.
  Drag feedback identifies the operation and destination.
- Closing a dirty editor, leaving Toolbars, switching profiles or quitting
  prompts for Apply, Discard or Stay. Pending script edits still require
  Save Script. Failed settings writes do not revoke existing approvals.
- Buttons accept optional tooltips, display overrides and profile shortcuts.
  Hiding a bar does not disable a shortcut. Disabled buttons/parents and
  conflicts still block it. Copying a button clears the copy's shortcut.
- Single-button JSON imports insert a new item with a fresh identity.
  **Test Button** previews the selected gesture. Only a separate **Run test**
  on a saved, enabled and locally approved program invokes a process.

See the [user workflow](../manual/13-commands-and-menus.md#customize-a-toolbar),
[native checklist](../MANUAL-TESTING.md#custom-application-toolbar) and
[future enhancements](../ROADMAP.md#future-toolbar-enhancements). The original
Phase 4 and independent macOS gates are not closed by automated tests.

## Summary

Make it possible to right-click where a button belongs, choose what it does, see how it will look, and apply it without editing JSON or Lua. Use the same editor for the existing Main toolbar, Workspace row and split-view Pane Action Bar. Keep right-click exclusively for customization. Support exact primary/middle-click combinations, safe file drops, and moves/copies across surfaces. No extra rows or arbitrary named toolbars.

**Example:** Right-click after Refresh → Add button → Program → Browse → choose an editor → Insert “Selected files” → preview two separate arguments → choose an icon → Apply. Review the exact program and approve it locally before first run. Optionally assign Shift+click to open the containing folder instead. Later, drag the button into a Workspace menu; changes to both bars stay in one undoable draft. Moving changes the approval surface.

## What exists and where the workflow breaks

| Area | Evidence and implication |
|---|---|
| Previous delivery | `6a9997e`, `ed8f199`, `af968cc`, `5a134e5` and subsequent work established recursive profiles, menus/overflow, Rust execution and Lua. `docs/STATUS.md`, `docs/DECISIONS.md` ADR-023/026/027 and the manual also describe newer Pane Action Bar, detached launch and workspace work. Preserve these rather than starting over. |
| Direct editing | `src/mainview/components/MainToolbar.tsx:428` and `:493` require entering Customize first, then right-clicking a visible button or creating a **Lua** button. The main-only dialog is not the Settings inspector. `MainToolbarMenu.tsx:79` still routes invocations independently, including from overflow. Pane uses More → Customize; Workspace has no button editor. |
| Lost edits (reproduced) | In isolated headless Chromium, Add Button wrote an enabled `New action` → `file.newFile` into local storage **before Apply**. Typing a label, selecting a different row and returning restored `New action`. `ToolbarItemsEditor.tsx` keeps only one item draft while add, reorder, duplicate, delete, reset and import go straight to `settingsStore.ts:104`. The first suggested pane command is a directional copy. Do not persist placeholder actions. |
| Discoverability and accessibility | Main and Pane are separate categories; Workspace is under File Lister (`SettingsDialog.tsx:2952`). The tree uses clickable rows and sibling arrows, no reparenting. In the same browser check 0 of 13 main tree rows were directly focusable. The inspector stacked below the list even at 1260 × 720 with the default dialog. No horizontal overflow was measured in the sampled editor containers at widths 1260, 820 and 520. This does not establish native layout acceptance. |
| Existing tools worth keeping | `MainToolbarActionEditor.tsx` already offers program browsing, platform paths, launch mode, variable chips and sample preview. `ProductIconPicker.tsx` supports search and bundled sets. But command lists are short and fixed, three OS paths compete for space, list preview joins values with commas, and the draft strip only renders top-level items. |
| Validation and trust | `MainToolbarButtonDialog.tsx` validates the result of `updateMainToolbarItem`, which can silently return the old valid config, and approves without passing detached mode. The Settings path passes mode but can report approval when no local path was approved. `mainToolbarConfigHelpers.ts:307` also blocks adding a **leaf** inside a third-level menu. Check the proposed tree before accepting edits, not a normalized fallback. |
| Layout and routing | Main has measured overflow and fixed actions. Pane has orientation-specific arrows, transfer hints, resize gaps and Compare behavior. `WorkspaceDisplayToolbar.tsx:81` uses fixed group priorities and also serves the Layout popover. `fileDragState.ts` handles internal gestures; `FileListView.tsx:2376` converts OS drop coordinates and routes directory transfers. A DOM-only drop handler would miss native drops. |
| Native boundary | `toolbar_contracts.rs` has one action per button, version 1. `toolbar_execution.rs` resolves by item ID and replaces approvals by profile/surface/item. `personal_lua.rs:339` stores managed scripts outside profiles. Existing approvals, linked scripts and hotkeys must not be reinterpreted as interchangeable. |

## Agreed UX

- **Normal use:** Right-click empty space for Add button / Menu / Separator, Customize and Settings. Right-click an item for Edit, Insert before/after, Duplicate, Move or Copy to…, Remove. Menus offer Add inside. Match the keyboard context-menu key and Shift+F10. The compact editor opens at that location; **Open full editor** keeps the same draft, selection, validation and history. Do not require Customize mode just to edit one button.
- **Customize mode:** Show handles, drop markers and Apply / Cancel on the live surfaces. Buttons, nested menus and overflow become editing targets, never action launchers. Keep the file lists usable as drag sources. The full Settings dialog edits through its own preview and tree rather than requiring drags through a modal overlay.
- **Settings → Toolbars:** Main | Workspace | Pane tabs, profile name and unsaved indicator. Each tab has visibility and relevant placement/display controls, an accurate preview, an item tree and a shared inspector. Keep Add and Apply/Cancel reachable. In a narrow dialog, switch between list and details with Back preserving selection, rather than pushing the inspector below hundreds of rows. Keep search, contextual help and existing entry points. Put import/export/reset under Advanced.
- **One transaction:** Select, switch tabs, open Help, or expand without losing changes. Undo/redo includes cross-bar moves as one operation. Apply commits all valid toolbar edits together; Cancel discards all since last Apply. Guard dirty close, category exit and profile changes. Script writes and executable approval are separate, clearly labeled operations, never implicit effects of editing.
- **Button details:** Search suggested and other eligible Tycho commands, choose a program, open a document, navigate to a folder, select a plugin command or link a personal Lua script. Suggest label/icon until manually overridden. Keep alternate actions under Advanced; show a readable gesture summary and a keyboard-accessible action list.

## Technical context and guardrails

SolidJS/strict TypeScript, existing styling and accessible controls, profile settings snapshots, Tauri 2/Rust. Preserve keyboard-first use, lazy guarded native imports, theme fallback, local trust, direct argv execution and the Lua broker. No shell strings, icon downloads/extraction, new Lua capabilities, macro recorder, menu-bar replacement, per-lister action rows or changes to the Layout popover. Keep fixed comparison, review, collection, split and window controls under their existing owners.

**Decision gate:** ADR-027 explicitly requires an amendment before adding a third action surface. Update it and ADR-023 for the existing Workspace row; do not treat it as a second main toolbar. Follow `docs/AGENTS/CODING-GUARDRAILS.md` and `docs/ARCHITECTURE.md`. No framework migration or matching migration recipes. No new UI library required. The source plan has no numbered requirements; identifiers below trace the agreed scope.

## Implementation steps and todos

### 1. Establish a compatible model and recoverable edits

**1.1 — Scope and compatibility (REQ-001, REQ-008).** T001: Amend `docs/DECISIONS.md`, `docs/ARCHITECTURE.md` and `docs/PLANS/CUSTOM-APPLICATION-TOOLBAR.md` with the Workspace surface, gesture and trust identities, separate script semantics, and independent acceptance gates. Record current default and customized fixtures before changing readers.

**1.2 — Version and validate (REQ-001, REQ-004, REQ-006, REQ-007).** T002: Extend `src/mainview/utils/mainToolbarConfigHelpers.ts`, `src/mainview/utils/workspaceToolbarConfigHelpers.ts`, `src/mainview/utils/settingsStoreHelpers.ts`, `src/types/tauri.types.ts` and `src-tauri/src/toolbar_contracts.rs` together. Read legacy flat and v1 trees idempotently; write a versioned v2 model with the existing primary action, optional normalized gesture bindings, typed folder/document targets, and a Workspace layout with four unique, root-only display group slots interleaved with custom items. Preserve actual current row order (Density first), hidden groups, enabled flags, compact placement, unknown provider references and all platform mappings. Fresh Workspace stays off. Keep group visibility/order independent of the popover. Count recursive custom items only: Main 256, Workspace 64, Pane 64; three menu levels with leaves allowed inside the third. Reject invalid candidate/import data with field and location, not truncation, normalization into defaults or a false success. Match Rust byte, identifier and argument limits. Keep startup recovery distinct from interactive validation.

**1.3 — Shared draft (REQ-002, REQ-005).** T003: In `src/mainview/state/toolbarEditorState.ts` (new), `src/mainview/state/settingsStore.ts`, `src/mainview/state/workspaceProfileActions.ts` and `src/mainview/utils/mainToolbarConfigHelpers.ts`, implement one profile-bound draft with stable selection per tab, history and reversible operations. Store incomplete inputs in the draft, not the persisted type. Coalesce typing; preserve text-field undo. Validate all affected trees, reject stale profile/snapshot changes, merge only toolbar-owned fields into current settings and persist/notify once. Storage failure retains the draft and last applied layout with actionable feedback. Guard close/Escape, profile switch and unsaved edits; no placeholder saves. Reuse the local draft pattern in `src/mainview/components/ComparisonSettings.tsx`.

### 2. Make every action predictable and safe

**2.1 — Native identity and approval (REQ-006, REQ-007, REQ-008).** T004: Update `src-tauri/src/toolbar_execution.rs`, `src-tauri/src/toolbar_contracts.rs`, `src-tauri/src/lib.rs`, `src/mainview/utils/toolbarExecutableActions.ts` and `src/types/tauri.types.ts`. Resolve the exact enabled action including ancestors in Rust, enforce surface limits, and key approvals by profile, surface, item, normalized gesture slot, launch mode and canonical executable. Legacy records map only to their original primary slot; preserve suggested VS Code behavior. Add a minimal status/review path for **saved** actions. Show Needs approval → Review → Approve separately; no automatic run. Distinguish absent mapping, invalid path, unapproved, denied and unavailable desktop. Do not inherit trust through imports, reset/reused IDs, copies, changed slots, changed mode/path or cross-surface moves; invalidate affected records without revoking unrelated buttons. Never include trust in exports. Keep contained timeout/cancel and detached semantics.

**2.2 — Invocation and gestures (REQ-003, REQ-006, REQ-007).** T005: Share availability and dispatch across `src/mainview/components/MainToolbar.tsx`, `src/mainview/components/MainToolbarMenu.tsx`, `src/mainview/components/PaneActionBar.tsx` and `src/mainview/utils/toolbarActions.ts` (new). Use exact sets of Shift/Ctrl/Alt/Meta on primary or middle clicks; forbid duplicate bindings and right-click. Unbound modified primary preserves normal primary behavior and original modifier context; unbound middle does nothing. A bound but unavailable action explains why and never falls through. Avoid duplicate click/auxclick and respect OS context-click conventions. Enter/Space invokes primary, a keyboard actions menu exposes alternates, and editing always wins over dispatch. Preserve registry visibility/when, plugin state, pane routing, comparison special cases, disabled reasons and focus return. Resolve folders through existing focused-pane navigation and ordinary documents through `src/mainview/state/openWithCommands.ts` only after native type/path validation. Reject launcher-like, executable or changed targets in the document route; never bypass program approval via a file association.

### 3. Build one editing experience

**3.1 — Inspector (REQ-003, REQ-006, REQ-008).** T006: Refactor `src/mainview/components/MainToolbarActionEditor.tsx`, `src/mainview/components/MainToolbarButtonDialog.tsx`, `src/mainview/components/ToolbarItemsEditor.tsx`, `src/mainview/utils/toolbarLuaActions.ts` and `src/mainview/state/personalLuaStore.ts` into shared fields without separate save pipelines. Use `src/mainview/state/commandRegistry.ts` metadata, not just enabled commands: surface suggestions first, filter non-user/hidden entries, search by label/category/ID, show unavailable reasons and effective shortcuts. Suggest label/icon; retain manual edits. Prioritize current OS program picker and working-folder Browse, fold other mappings away, explain launch modes, insert selection/folder variables with list rules and show indexed sample argv plus cwd, missing/fallback and split cases. Reuse `ProductIconPicker.tsx` and existing Lua snippets. Show exact gesture and trust status. Keep loaded plugin selection and explicit **Save Script** independent of Apply. Resolve linked script by original managed command, never a copied item ID. Warn that edits affect every link and that Cancel cannot revert an explicit script save. Do not write, reload or approve on preview.

**3.2 — Settings and preview (REQ-001, REQ-002, REQ-003, REQ-009).** T007: Consolidate `src/mainview/components/SettingsDialog.tsx`, `src/mainview/components/MainToolbarSettings.tsx`, `src/mainview/components/PaneActionBarSettings.tsx` and `src/mainview/components/ToolbarItemsEditor.tsx`; update `src/mainview/state/settingsDialogState.ts`, `src/mainview/utils/settingsSearchIndex.ts`, `src/mainview/state/registerDefaultCommands.ts` and `src/App.css`. Retain old routes/search terms as links to the right tab; replace duplicate File Lister controls with a link. Preview nested items, labels, enabled state, collapsed items, compact title bar, workspace groups and both pane orientations without execution. Show counts, empty/hidden recovery, inline errors and a focusable first error across tabs. Make tree rows keyboard-selectable with roving focus, expand/collapse, announced changes and focus restoration. Keep JSON transfer and confirmed reset undoable in draft.

**3.3 — On-bar editing (REQ-001, REQ-003, REQ-004, REQ-009).** T008: Wire `src/mainview/components/MainToolbar.tsx`, `src/mainview/components/MainToolbarMenu.tsx`, `src/mainview/components/WorkspaceDisplayToolbar.tsx`, `src/mainview/components/PaneActionBar.tsx`, `src/mainview/components/WorkspaceShell.tsx` and `src/App.css` to the shared draft and compact editor. Support exact insertion points, edit and context commands on all three bars, nested and overflow entries, including unavailable items. Preserve accessible empty targets when customizing. Render ordered Workspace groups and actions with measured overflow, including custom-only rows. Do not change `LayoutPopover.tsx` behavior. Separate drag handles from window drag regions, display selectors and pane divider gaps. Restore focus on dismissal; prevent all invocation from previews and Customize mode.

### 4. Arrange and create by drag

**4.1 — Structural edits (REQ-004, REQ-005, REQ-009).** T009: Add before/after/inside moves and copies to `src/mainview/utils/mainToolbarConfigHelpers.ts`, `src/mainview/state/toolbarEditorState.ts` and `src/mainview/components/ToolbarItemsEditor.tsx` and share them with the on-bar editing targets. Reuse applicable `packages/solid-tree/src/addons/createTreeKeyboard.ts` and `createTreeDnd.ts` patterns without requiring native HTML drag. Show insertion markers and a copy modifier hint, hover-open menus/tabs, support Escape, and provide keyboard Move/Copy to, indent/outdent and reorder. Check cycles, whole-subtree depth/capacity, source/destination IDs and group constraints before either side changes. Moves preserve identity where safe; allocate collision-free IDs for copies and conflicts, keep Lua links explicit. A failed move leaves both trees intact. One Undo restores both.

**4.2 — Drop to create (REQ-007, REQ-008).** T010: Extend `src/mainview/state/fileDragState.ts`, `src/mainview/components/views/FileListView.tsx` and toolbar drop targets with an exclusive toolbar hit-test before pane transfer/OS handoff. Handle both internal drags and Tauri external drops with existing physical-to-CSS scaling, cleanup and no double dispatch. In normal or Customize mode, one local path opens a review draft at the marker: folder → navigate, ordinary document → default application, program → current-platform executable. Show target, suggested name/icon and destination. Reject multiple, missing, ambiguous or unsupported paths with guidance. No file operation, command, script write or approval on drop, preview or cancellation. Revalidate on use.

### 5. Verify and document

**5.1 — Acceptance (REQ-001 through REQ-009).** T011: Run the checks below, update affected expectations and focused regressions in the existing suites, and document the new workflow in `docs/manual/04-tabs-and-split-panes.md`, `docs/manual/09-drag-and-drop.md`, `docs/manual/13-commands-and-menus.md`, `docs/manual/14-customizing-the-layout.md`, `docs/MANUAL-TESTING.md`, `docs/STATUS.md` and the toolbar plan. Update `scripts/linux-native-harness/t13_settings_toolbar_editor.py` and affected release harness selectors. Keep outstanding platform evidence explicit.

## Verification and completion criteria

1. **Draft and entry parity:** Repeat the reproduced case. Before Apply, storage and live commands stay unchanged; selecting another row/tab and returning retains edits. Compact → full → Help → back preserves state. Apply once, restart, switch profiles, export/import, then reset/undo. Invalid or stale drafts cannot partially commit. Verify explicit script-save and approval failures are not reported as success.
2. **Structure and layout:** Test 256/64/64 and limit+1, three menus plus a leaf versus a fourth menu, cycles and over-capacity subtree copies. Check keyboard-only reparenting and undo across bars. At 520 × 720 and wide, reach the final item and Apply without clipping. Verify compact main, fixed clusters, Workspace with all/no display groups, unchanged popover, pane orientation and resize. No action runs during editing, including in overflow.
3. **Actions:** Use the same primary, middle and chord cases inline, nested and in overflow. Verify command enablement, selected paths with spaces/quotes/Unicode, separate argv elements, invalid working directory, missing split context/provider, actual launch mode and approval isolation. Check old v1 imports and fresh defaults. Use disposable fixtures, not owner profiles or programs.
4. **Drag:** Verify internal and OS drops, scaled displays, cancelled and multi-path drops, changed target type, and ordinary pane transfers/drag-out unaffected. Confirm no implicit execution or approval.
5. **Run narrowly per change:** `bun run typecheck`; `bun run test:ts` with affected `tests/unit/` helpers (toolbar config, executable/Lua actions, settings, file drag); `cargo test --manifest-path src-tauri/Cargo.toml toolbar`; `bunx playwright test tests/e2e/{menu-palette-toolbar,dual-pane-commands,lister-sections,settings-search,profile-management,developer-toolbar}.spec.ts --project=edge --workers=4` with relevant selectors. Check native changes with Clippy, then `bun run build` and `git diff --check`. Record actual browser/OS; web mocks cannot prove native approval, OS drag, process behavior or screen-reader usability.
6. **Release evidence:** Announce visible native validation first. Preserve prior Linux and Windows Narrator evidence, retest changed workflows, and leave Windows release argv/cwd/list capture and narrow/256-item trace inspection open until observed. Real macOS helper and VoiceOver remain a separate blocking gate. No native acceptance inferred from this plan.

## Requirement mapping

| ID | Agreed outcome | Plan items | Completion evidence |
|---|---|---|---|
| REQ-001 | Three existing surfaces, mixed Workspace row, compatible profiles | 1.1, 1.2, 3.2, 3.3, 5.1 | Legacy layouts, hidden flags, unchanged Layout popover |
| REQ-002 | One Toolbars page and one undoable transaction | 1.3, 3.2, 5.1 | Draft retention, Apply, Cancel, restart and isolation |
| REQ-003 | Right-click quick edit and guided full editor | 2.2, 3.1, 3.2, 3.3, 5.1 | Same item, controls and help from either entry |
| REQ-004 | Editable menus, overflow and workspace groups | 1.2, 3.3, 4.1, 5.1 | Exact insertion and depth/capacity boundaries |
| REQ-005 | Drag and keyboard move/copy across bars | 1.3, 4.1, 5.1 | Atomic transfer and one-step undo |
| REQ-006 | Exact primary/middle gestures, searchable commands and program setup | 1.2, 2.1, 2.2, 3.1, 5.1 | Single dispatch, truthful availability and argv preview |
| REQ-007 | Internal and external single-path drop to review | 1.2, 2.1, 2.2, 4.2, 5.1 | Correct document, folder or program target with no side effects |
| REQ-008 | Separate approval and linked local script lifecycle | 1.1, 2.1, 3.1, 4.2, 5.1 | Rust approval isolation, no transferable trust, explicit Save Script |
| REQ-009 | Keyboard access, safe preview, responsive rendering | 3.2, 3.3, 4.1, 5.1 | Focus, nested and narrow checks; native evidence tracked separately |
