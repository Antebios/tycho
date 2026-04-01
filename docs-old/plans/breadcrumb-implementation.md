# Breadcrumb Implementation Plan

## Overview
Implement a modern breadcrumb navigation bar above the file list within the central workspace area. The breadcrumb will provide a visual representation of the current directory path, allow users to click individual directories in the path to navigate backwards, and automatically update based on the currently active tab.

## Requirements
- Display above the file lister and below the tab bar.
- Visually reflect the full directory path of the active tab.
- Clickable links for each segment of the path to jump back up the directory tree.
- A modern chevron icon between directory names.
- Update dynamically when files/directories change or when switching tabs.
- Clean and modern MVP styling.

## Implementation Steps
- [ ] **Step 1:** Create `Breadcrumb.tsx` component in `src/mainview/components/`.
  - Accept `path` and `onNavigate` props.
  - Parse the current path into clickable segments.
- [ ] **Step 2:** Add styling for the breadcrumb to `src/mainview/app.css`.
  - Container styles: padding, background, border.
  - Item styles: hover state, color, cursor.
  - Chevron visual spacing and color.
- [ ] **Step 3:** Integrate `Breadcrumb` into `src/mainview/components/WorkspaceShell.tsx`.
  - Place it below the `.tab-bar` but above `.tab-content`.
  - Pass the active tab's path and a navigation handler (e.g., `handleOpenDirectory`).

## Edge Cases
- Handling the root directory (e.g., `/` on Linux/macOS or `C:\` on Windows).
- If no tab is active, either hide the breadcrumb or show a placeholder.