# Documentation History

This repository keeps active documentation concise and current. Retired
planning artifacts, session logs, stale test ledgers, and baseline-generation
reports are preserved by Git history rather than duplicated in the active
documentation tree.

## Retired On July 29, 2026

- The March 2026 documentation baseline report formerly named
  `COMPLETION-SUMMARY.md`.
- The MVP1-only test tracker, whose counts and commands no longer represented
  the MVP2 test suite.
- Superseded session snapshots previously accumulated in the session-resume
  document.
- The completed icon-theming implementation plan; its maintained contract and
  security constraints now live in `THEMING.md`, `ARCHITECTURE.md`, and ADR-017.

## Retired On August 12, 2026

- The completed ADR-018 File Lister implementation plan and its phase-oriented
  manual test checklist. Their lasting architecture and behavior live in
  `DECISIONS.md`, `ARCHITECTURE.md`, `USER-MANUAL.md`, and `MVP2/README.md`.
- The action-ordered File Lister manual acceptance runbook. Linux and Windows
  acceptance results remain summarized in `STATUS.md`; the original runbook
  and detailed delivery evidence remain available in Git history.

Future File Lister enhancements must begin as a new scoped roadmap effort.
They do not reopen the completed ADR-018 delivery plan or restore these retired
execution artifacts by default.

The maintained [manual regression guide](MANUAL-TESTING.md) added on August 12,
2026 is not a restoration of those phase-oriented artifacts. It is a reusable
current-product checklist for File Lister presentation and Settings regression
testing, intended to remain accurate as those surfaces evolve.

## Retired On September 25, 2026

- The completed in-app Help and User Manual delivery plan. Its lasting product,
  security, and ownership contracts live in `USER-MANUAL.md`,
  `ARCHITECTURE.md`, and `STATUS.md`. The phase checklist, portable checkpoint,
  and detailed delivery evidence are retired with no remaining Help follow-up.

## Retired On October 6, 2026

- The completed Saved Tab Groups implementation plan. Its lasting contract
  lives in ADR-025, `USER-MANUAL.md`, and `ARCHITECTURE.md`; acceptance
  results are in `STATUS.md`, and `MANUAL-TESTING.md` keeps the reusable
  checklist. Future Tab Groups enhancements need a new scoped plan.

## Retired On October 30, 2026

- The completed Marquee Selection plan. Windows was accepted October 6 and
  Linux on October 30 (an automated WebKitGTK pass plus the owner's manual
  drag-out check). The lasting behavior lives in `USER-MANUAL.md` and the
  `file-operations` E2E specs. Results are in `STATUS.md`.
- The completed Path Row And Manage Menu plan (Alpha UX R5 + R21). Windows
  was accepted October 13 and Linux on October 30. The adopted designs remain
  in `PLANS/ALPHA-UX-REVIEW.md`, the behavior lives in `USER-MANUAL.md` and
  `tests/e2e/path-row-manage-menu.spec.ts`, and results are in `STATUS.md`.

## Retired On October 31, 2026

- The eleven completed Alpha UX P0/P1 group plans: First-Run Defaults,
  Keyboard Basics, Menu Availability And Go, Selection Tools, Settings Search,
  Breadcrumb Navigation, Developer Toolbar, Dual-Pane Commands, Layout
  Popover, Platform Title Bars, and Go to Anything. Each was accepted on
  Windows (October 13–16) and Linux (October 30; Platform Title Bars on
  October 16 on all three platforms). The lasting contracts live in
  ADR-029, the ADR-023 R7 amendment, the ADR-027 Detached Launch amendment,
  `ARCHITECTURE.md`, and `USER-MANUAL.md`, plus the E2E specs. The adopted
  designs and the remaining P2 decisions stay in `PLANS/ALPHA-UX-REVIEW.md`,
  and results are in `STATUS.md`.
- The completed October 28–30 Linux Regression work-effort plan. Its results
  and fixes are summarized in `STATUS.md`. Its reusable manual spot-checks,
  findings, and harness notes moved to
  `scripts/linux-native-harness/README.md`.

## Retired On November 26, 2026

- The completed Pane Controller plan (Alpha UX R20). It was accepted on Linux
  and Windows on November 6. The lasting contract is the pane module note in
  `ARCHITECTURE.md` (`components/views/pane/`), plus `Shift+Delete` and the
  keyboard reference in `USER-MANUAL.md`. Unit coverage is in
  `tests/unit/paneController.test.ts`.
- The completed Folder Sizes, Dates, and Activity Groups plan (Alpha UX R17 +
  R19). It was accepted on Linux and Windows on November 6, including the
  folder-size modes, Details/Preview following the focused pane, narrow
  Search, dock tab labels, and the More dropdown. The lasting contracts are
  the folder-size, date-display, and dock-tab notes in `ARCHITECTURE.md` and
  the matching `USER-MANUAL.md` sections. Coverage is in
  `tests/e2e/folder-sizes-and-date-format.spec.ts`,
  `tests/e2e/activitybar-statusbar.spec.ts`, and the unit specs.
- Both plans' acceptance results are in `STATUS.md`. Their reusable manual
  checks stay in `MANUAL-TESTING.md`. The
  [Alpha UX Review](PLANS/ALPHA-UX-REVIEW.md) is not retired. It stays the
  delivery tracker until every recommendation and render-parity item is
  delivered (owner, November 26).

To recover a retired document, inspect the relevant commit through the version
control history. Do not restore it to the active docs tree unless it becomes a
maintained source of truth again.

## Active Documentation Sources

- [STATUS.md](STATUS.md) — dated delivery status and current scope
- [AGENTS/](AGENTS/) — coding context, guardrails, and workflow
- [ROADMAP.md](ROADMAP.md) — future milestone boundaries and deferred work
- [MVP2/README.md](MVP2/README.md) — completed milestone record
- [ARCHITECTURE.md](ARCHITECTURE.md) and [DECISIONS.md](DECISIONS.md) — design
  and decision records
- [HANDOFF/SESSION-RESUME.md](HANDOFF/SESSION-RESUME.md) — current session
  handoff only
- [MANUAL-TESTING.md](MANUAL-TESTING.md) — repeatable manual regression guide
