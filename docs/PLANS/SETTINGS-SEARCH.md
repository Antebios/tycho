# Settings Search

> **Workstream status:** COMPLETE — accepted on Windows and Linux (Linux
> October 30, 2026)
>
> **Linux (October 28–30, 2026):** automated harness pass plus the owner's
> manual checks on Omarchy/Hyprland. See [Linux
> Regression](LINUX-REGRESSION.md).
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

## Implementation Notes (October 15, 2026)

- Index and `searchSettings`: `src/mainview/utils/settingsSearchIndex.ts`
  (43 entries), unit-tested in `tests/unit/settingsSearchIndex.test.ts`.
- Deviation from step 2: instead of `data-setting-id` attributes across the
  3,000-line dialog, a result is located by its indexed label text inside
  the category content (visually hidden text skipped) and widened to its
  `label`, `fieldset`, field, or heading. The drift test makes the label the
  stable anchor.
- The search input is a `combobox` named **Search settings** with a
  **Matching settings** listbox; `↓`/`↑` and `Enter` choose a result, and
  the target gets a two-second `settings-search-highlight` outline. In the
  narrow rail the results flow horizontally.
- Desktop-only settings (Lua, VSIX install, Open VSX) are not indexed
  individually because web-mode E2E cannot render them; **Installed
  extensions** covers that category.
- E2E: `tests/e2e/settings-search.spec.ts` (keyboard reveal, click reveal,
  drift over every entry); `appearance.spec.ts` uses the new name.
- Validation: typecheck, 798 unit tests (only the known Lua store suites
  fail), production build, and all 231 Edge E2E tests pass. The owner's
  Windows manual pass succeeded on October 15.
