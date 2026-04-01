# Workspace Shell UX Context (AI Agent Reference)

## Purpose

This document defines the expected UX direction for Tycho's workspace shell so future AI agents can make aligned decisions without re-interpreting intent.

The shell should feel familiar to users who are experienced with VS Code, while still supporting Tycho's file-manager goals.

## Product UX North Star

- **Familiarity first**: interaction patterns should feel like VS Code where practical.
- **Low cognitive load**: predictable placement, predictable toggles, predictable panel behavior.
- **Progressive power**: start with clear defaults and allow richer layouts over time.
- **Composable foundation**: shell regions and views must be modular for future plugin content.

## UX Goals

1. Build a shell users can understand in seconds if they know VS Code.
2. Keep primary navigation and panel interactions consistent and reversible.
3. Make panel state obvious (open/closed/collapsed/active).
4. Prioritize structure correctness over feature breadth in early iterations.
5. Ensure view content can be swapped without changing shell layout primitives.

## UX Objectives (Current Program)

- Provide a stable shell with:
  - left activity bar
  - side panel regions
  - center content region
  - bottom panel region (reserved for future expansion)
  - status bar
- Support panel actions:
  - open/close
  - collapse/expand
  - resize via drag handle
  - dock assignment via context menu (where applicable)
- Support sidebar view switching from activity actions (for example Files vs Git).
- Keep visual styling close to VS Code dark baseline.

## Interaction Model (Required)

### Activity Bar

- Activity buttons represent **views**, not arbitrary panel instances.
- Clicking an activity opens its associated sidebar view.
- Clicking the same active activity again toggles that view closed.
- Active activity state must be visually obvious.

### Sidebar Views

- Sidebars must support **content swapping** by view type (for example `files`, `git`, `empty`).
- The shell should be able to load different view content into a sidebar without changing global layout.
- View header/title should reflect the current loaded view.

### Panel Header Controls

- Collapse/expand control remains available.
- Close uses an **X icon** semantics (close panel) rather than hide/visibility metaphor.
- Right-click context menu is the mechanism for dock changes.

### Resizing and Layout

- Resize should feel direct and stable with pointer drag.
- Center region remains the anchor; side and bottom regions adjust around it.
- Collapsed panels should still provide an affordance to re-expand.

## Feature Expectations for Future Agent Work

### Must Preserve

- VS Code-like left activity bar behavior.
- Ability to swap sidebar content by selected activity/view.
- Reusable panel container component with view-dependent body rendering.
- State-driven shell layout (single source of truth in store).

### Expected Next UX Features

- Replace placeholders with real File Tree and Source Control view components. ✅ **COMPLETED** - MVP1 now includes functional file tree navigation and directory tabs.
- Keep same shell contract while adding richer content.
- Support secondary sidebar behavior patterns only if it does not compromise primary sidebar predictability.
- Add keyboard-first navigation and command actions after baseline interactions remain stable.

## Current Status (March 2026)

**MVP1 Complete** - The shell foundation has been implemented and extended beyond original Phase 1 scope:

- ✅ VS Code-style shell with dockable panels
- ✅ Functional file tree navigation (not placeholder)
- ✅ Directory tabs with persistence
- ✅ File list view with metadata
- ✅ Workspace save/restore functionality
- ✅ All Phase 1 checklist items completed

The implementation now provides a working file manager foundation ready for MVP2 features (file operations, search, etc.).

## Guardrails for AI Agents

### Do

- Reuse existing shell primitives before adding new layout structures.
- Keep behavior consistent with VS Code mental models unless explicitly overridden.
- Prefer simple, clear interactions over novel behavior.
- Update this document when UX decisions materially change.

### Do Not

- Introduce new shell regions without explicit approval.
- Add decorative UX complexity that changes interaction expectations.
- Break activity-to-view mapping semantics.
- Change panel action meanings (close, collapse, dock) implicitly.

## Decision Log Snapshot

- Shell direction prioritizes **"VS Code feel"** before adding advanced Tycho features.
- Current emphasis is to finalize shell structure and interaction correctness first.
- Future feature work should build on this contract, not bypass it.

## Change Management

When UX behavior changes:

1. Update this file first.
2. Reflect any affected behavior in implementation docs.
3. Keep naming aligned across state types, components, and activity actions.

This file is the primary UX context reference for shell-related AI agent tasks.

## Phase Implementation Checklist (Shell Foundation)

Use this checklist to sequence shell work before adding deeper feature modules.

### Phase 1 — Foundation Hardening (Now)

1. **State Contract Freeze**
   - Define stable panel and view contracts in `panelStore` (`PanelConfig`, `PanelView`, actions).
   - Add explicit shape for future extensibility (view metadata, panel capabilities).
   - **Acceptance criteria**:
     - No shell component depends on ad-hoc local panel state.
     - `WorkspaceShell`, `ActivityBar`, and `Panel` read from a single canonical store.

2. **Layout Persistence (MVP)**
   - Persist and restore: panel visibility, collapse state, sizes, dock side, and active view.
   - Load persisted layout on app boot with safe defaults.
   - **Acceptance criteria**:
     - A user can close/reopen app and keep shell layout.
     - Invalid persisted data falls back to default layout without runtime errors.

3. **Interaction Regression Safety**
   - Add focused tests for open/close, collapse/expand, resize, and dock reassignment behavior.
   - **Acceptance criteria**:
     - Core shell interaction tests pass in CI/local runs.
     - Regressions in panel behavior are caught by automated tests.

### Phase 2 — VS Code Feel Parity (Near Term)

1. **Keyboard-First Shell Controls**
   - Add baseline shortcuts for sidebar toggle, panel focus, and view switching.
   - **Acceptance criteria**:
     - Primary shell actions are available without mouse input.
     - Focus indicators and state are visually clear.

2. **Accessibility + Focus Model**
   - Add ARIA semantics for activity items, panels, and panel controls.
   - Implement predictable focus order and Escape/Enter behavior.
   - **Acceptance criteria**:
     - Keyboard navigation works end-to-end across activity bar and side panels.
     - Panel state is communicated through accessible labels/states.

3. **View Container Contract**
   - Keep shell static while swapping Files/Git/other views by view ID.
   - **Acceptance criteria**:
     - Changing activity swaps view content without layout flicker or remount bugs.
     - View title/header always reflects active view.

### Phase 3 — Extensibility Enablement (Before Plugin Scale)

1. **Sidebar View Registry Stub**
   - Introduce a small registration contract (for example, `registerSidebarView`) for built-in and future plugin views.
   - **Acceptance criteria**:
     - New views can be registered and resolved without changing shell layout code.
     - Built-in views (Files/Git) use the same registration path.

2. **Telemetry Hooks (Lightweight)**
   - Add optional event hooks for shell interactions (toggle, resize, switch-view) for diagnostics and UX tuning.
   - **Acceptance criteria**:
     - Interaction events can be observed in development without impacting UX performance.

## Delivery Rules for AI Agents

- Implement in phase order unless user explicitly reprioritizes.
- Keep each pull request scoped to one checklist item where possible.
- Update this checklist status when an item is completed or deferred.
- Do not start advanced content features until all Phase 1 items are complete.

## Definition of Done (Shell Phase)

The shell foundation phase is complete when:

- Phase 1 checklist items are implemented and validated.
- Shell behavior is stable under repeated open/close/resize/dock interactions.
- Layout and view state survive app restart.
- Future agents can add new sidebar views without changing core shell structure.
