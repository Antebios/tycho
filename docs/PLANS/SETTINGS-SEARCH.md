# Settings Search

> **Workstream status:** PLANNED — NOT STARTED
>
> Adopted October 14, 2026 from the [Alpha UX Review](ALPHA-UX-REVIEW.md) as
> R13 (finding F13). Second P1 group. No ADR change.

## Scope

The Settings search box finds individual settings, not only category names.

- A maintained index lists each setting's label, the category that owns it,
  and optional keywords (for example "hidden" for **Show hidden files**).
- Typing filters categories to those whose name **or** any indexed setting
  matches, and shows a result list of matching settings under the search
  box. Choosing a result opens its category, scrolls the setting into view,
  and briefly highlights it.
- The search box keeps its accessible name, renamed **Search settings**.
- Drift guard: an E2E test opens each category and checks every indexed
  label is rendered, so a renamed setting fails the build instead of
  silently disappearing from search.

## Work Order

1. `settingsSearchIndex.ts` with a pure `searchSettings(query)` and unit
   tests (case-insensitive, multi-word AND, keyword matches).
2. Stable `data-setting-id` anchors on indexed settings in
   [SettingsDialog.tsx](../../src/mainview/components/SettingsDialog.tsx).
3. Result list, keyboard navigation (arrows, `Enter`), scroll and highlight.
4. E2E search and drift tests; [USER-MANUAL](../USER-MANUAL.md); STATUS.

## Acceptance

- Searching a setting's label or keyword lists it and filters the category
  rail; choosing it lands on the visible setting.
- Category-name search behaves as before.
