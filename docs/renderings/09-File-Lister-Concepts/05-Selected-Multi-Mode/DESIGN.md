# Selected Direction — Composable Multi-Mode Lister

**Status:** Selected for implementation  
**Decision:** ADR-018

## Decision

Tycho will not pick one rendering and discard the others. It will implement one shared lister presentation system with four selectable **control layouts** in **Settings → File Lister**:

| Control layout    | Rendering source     | Intended user                                                    |
| ----------------- | -------------------- | ---------------------------------------------------------------- |
| **Clean**         | Command Capsule      | Default; maximum content space and keyboard use                  |
| **Balanced**      | Adaptive Command Bar | Common controls visible without a dense toolbar                  |
| **Section Focus** | Section-Led Lister   | Users who organize and scan primarily by directory/file sections |
| **Inspector**     | Control Rail         | Users who want persistent, fully labelled presentation controls  |

These are layouts over one component/state model—not four lister implementations.

## Shared behavior in every layout

Every layout receives the best reusable parts of all four explorations:

- **From Command Capsule:** compact summaries and an unmistakable amber indicator whenever hidden items are visible.
- **From Section-Led:** labelled, collapsible Directories and Files sections with visible/total counts; quieter in Clean and Balanced, more prominent in Section Focus.
- **From Adaptive Command Bar:** responsive priority collapse and a Control Visibility setting independent from row Density.
- **From Control Rail:** one fully labelled inspector surface, available as the Inspector layout and as the canonical advanced-options content reused by popovers in other layouts.

Every layout exposes identical commands, shortcuts, sorting, separation, hidden-item, column, and view-mode capabilities. Switching layouts never changes a tab's presentation state.

## Settings model

### Control layout

- `clean` — compact View and Sort capsules plus overflow. Product default.
- `balanced` — adaptive mode, sort, separation, and overflow groups.
- `section-focus` — minimal global controls; expanded section headers carry counts, collapse, and sort summaries.
- `inspector` — collapsible presentation rail plus a minimal breadcrumb row.

### Control visibility

Independent from the layout:

- `minimal` — summaries and overflow only.
- `standard` — common mode and sort controls visible. Default.
- `expanded` — section, column, filtering, and visibility controls remain visible where width permits.

### Density

The existing `compact`, `comfortable`, and `spacious` setting continues to affect target, row, icon, and type size only. It never selects a control layout or visibility level.

## Responsive contract

- The selected layout never silently changes.
- Controls collapse by priority into the same overflow/popover content when space is constrained.
- Inspector reduces to a narrow rail handle below its width threshold and in narrow split panes.
- Section Focus moves section actions into each section's overflow before truncating labels or counts.
- Hidden-items-visible remains persistent in every responsive state.

## State ownership

- `listerControlLayout` and `listerControlVisibility` are profile settings and seed the shell presentation.
- Mode, sort, separation, hidden visibility, columns, filters, and section collapse remain owned by each tab.
- A user can change the global control layout without changing any open tab's state.
- Tab moves between panes preserve all presentation state.

## Component strategy

Implement one component family:

- `ListerChrome` selects the control-layout arrangement.
- `ListerPresentationControls` contains shared commands and accessible labels.
- `ListerSections` renders the shared section model with a prominence variant.
- `ListerPresentationPanel` is the single advanced-options body used by Clean/Balanced popovers and Inspector's rail.
- `HiddenItemsIndicator` is always mounted when the active tab shows hidden items.

This avoids behavioral drift and keeps primary/split panes symmetrical.

## Settings UX

Settings uses four selectable preview cards rather than a plain dropdown. Each card has a name, concise description, and miniature layout preview. Below the cards are independent controls for Control Visibility and Density, followed by defaults for new tabs. Changes preview live and persist with workspace profiles.

## Default

- Control layout: **Clean**
- Control visibility: **Standard**
- Density: **Compact**
- New-tab separation: **Directories and Files sections**
- New-tab hidden items: **Off**

## Accessibility

- Layout choice does not alter command names or keyboard shortcuts.
- Every popover and rail uses the same focus order and labels.
- Section headers expose expanded state and visible/total counts.
- Responsive collapse never removes keyboard access.
- Settings preview cards are a single-select radiogroup with explanatory text.
