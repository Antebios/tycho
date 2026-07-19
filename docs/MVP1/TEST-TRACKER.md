# MVP1 Test Tracker

Purpose: Track test coverage incrementally so we always know what tests we want, what exists now, and what is still pending.

Last updated: July 17, 2026
Owner: AI agent + repo maintainers

## Status Legend

- `planned`: identified and approved, not yet implemented
- `in-progress`: currently being added
- `implemented`: exists in repo
- `verified`: implemented and passing in current run
- `deferred`: intentionally postponed with rationale

## Master Test Registry

Use this as the canonical table for all tests (existing and planned).

| Test ID         | Layer       | Area                      | Test Name / Scope                                           | Source File                                          | Framework                       | Status   | Priority | Owner            | Command                 | Last Verified | Notes                                                |
| --------------- | ----------- | ------------------------- | ----------------------------------------------------------- | ---------------------------------------------------- | ------------------------------- | -------- | -------- | ---------------- | ----------------------- | ------------- | ---------------------------------------------------- |
| UT-RUST-001     | Unit        | File operations           | validate_leaf_name_trims_valid_input                        | src-tauri/src/lib.rs                                 | cargo test                      | verified | P1       | AI + maintainers | bun run test:rust       | 2026-04-15    | Valid trim behavior                                  |
| UT-RUST-002     | Unit        | File operations           | validate_leaf_name_rejects_invalid_names                    | src-tauri/src/lib.rs                                 | cargo test                      | verified | P1       | AI + maintainers | bun run test:rust       | 2026-04-15    | Reject empty and path separators                     |
| UT-RUST-003     | Unit        | Conflict naming           | split_name_for_conflict_preserves_extension_for_files       | src-tauri/src/lib.rs                                 | cargo test                      | verified | P1       | AI + maintainers | bun run test:rust       | 2026-04-15    | Extension preserved                                  |
| UT-RUST-004     | Unit        | Conflict naming           | split_name_for_conflict_keeps_directories_without_extension | src-tauri/src/lib.rs                                 | cargo test                      | verified | P1       | AI + maintainers | bun run test:rust       | 2026-04-15    | Directories unchanged                                |
| UT-RUST-005     | Unit        | Conflict naming           | resolve_unique_target_path_returns_original_when_available  | src-tauri/src/lib.rs                                 | cargo test                      | verified | P1       | AI + maintainers | bun run test:rust       | 2026-04-15    | No rename when unique                                |
| UT-RUST-006     | Unit        | Conflict naming           | resolve_unique_target_path_increments_when_conflict_exists  | src-tauri/src/lib.rs                                 | cargo test                      | verified | P1       | AI + maintainers | bun run test:rust       | 2026-04-15    | name (1), name (2) flow                              |
| UT-RUST-007     | Unit        | File operations           | execute_copy_auto_renames_on_conflict                       | src-tauri/src/lib.rs                                 | cargo test                      | verified | P1       | AI + maintainers | bun run test:rust       | 2026-04-15    | Copy conflict auto-rename                            |
| UT-RUST-008     | Unit        | File operations           | execute_cut_auto_renames_on_conflict_and_removes_source     | src-tauri/src/lib.rs                                 | cargo test                      | verified | P1       | AI + maintainers | bun run test:rust       | 2026-04-15    | Cut conflict auto-rename + source removed            |
| UT-TREE-001     | Unit        | Tree package              | createTreeDnd test suite                                    | packages/solid-tree/tests/createTreeDnd.test.ts      | Vitest                          | verified | P1       | AI + maintainers | bun run test:solid-tree | 2026-04-15    | Existing suite                                       |
| UT-TREE-002     | Unit        | Tree package              | createTreeIcons test suite                                  | packages/solid-tree/tests/createTreeIcons.test.ts    | Vitest                          | verified | P1       | AI + maintainers | bun run test:solid-tree | 2026-04-15    | Existing suite                                       |
| UT-TREE-003     | Unit        | Tree package              | createTreeKeyboard test suite                               | packages/solid-tree/tests/createTreeKeyboard.test.ts | Vitest                          | verified | P1       | AI + maintainers | bun run test:solid-tree | 2026-04-15    | Existing suite                                       |
| UT-TREE-004     | Unit        | Tree package              | createTreeState test suite                                  | packages/solid-tree/tests/createTreeState.test.ts    | Vitest                          | verified | P1       | AI + maintainers | bun run test:solid-tree | 2026-04-15    | Existing suite                                       |
| UT-TREE-005     | Unit        | Tree package              | flattenTree test suite                                      | packages/solid-tree/tests/flattenTree.test.ts        | Vitest                          | verified | P1       | AI + maintainers | bun run test:solid-tree | 2026-04-15    | Existing suite                                       |
| UT-TREE-006     | Unit        | Tree package              | pathUtils test suite                                        | packages/solid-tree/tests/pathUtils.test.ts          | Vitest                          | verified | P1       | AI + maintainers | bun run test:solid-tree | 2026-04-15    | Existing suite                                       |
| E2E-UI-001      | E2E         | Workspace shell           | workspace shell loads                                       | tests/e2e/workspace-smoke.spec.ts                    | Playwright                      | verified | P1       | AI + maintainers | bun run test:e2e        | 2026-04-15    | Checks .workspace-shell, .grid-center, .activity-bar |
| E2E-UI-002      | E2E         | Workspace shell           | explorer module is visible in shell                         | tests/e2e/workspace-smoke.spec.ts                    | Playwright                      | verified | P1       | AI + maintainers | bun run test:e2e        | 2026-04-15    | Explorer text visible                                |
| UT-RUST-009     | Unit        | File operations           | execute_rename_renames_file_on_disk                         | src-tauri/src/lib.rs                                 | cargo test                      | verified | P1       | AI + maintainers | bun run test:rust       | 2026-04-15    | Happy path rename                                    |
| UT-RUST-010     | Unit        | File operations           | execute_rename_rejects_invalid_name                         | src-tauri/src/lib.rs                                 | cargo test                      | verified | P1       | AI + maintainers | bun run test:rust       | 2026-04-15    | Path separator in name rejected                      |
| UT-RUST-011     | Unit        | File operations           | execute_delete_removes_a_file                               | src-tauri/src/lib.rs                                 | cargo test                      | verified | P1       | AI + maintainers | bun run test:rust       | 2026-04-15    | File delete                                          |
| UT-RUST-012     | Unit        | File operations           | execute_delete_removes_a_directory                          | src-tauri/src/lib.rs                                 | cargo test                      | verified | P1       | AI + maintainers | bun run test:rust       | 2026-04-15    | Recursive dir delete                                 |
| UT-RUST-013     | Unit        | File operations           | execute_new_file_creates_empty_file                         | src-tauri/src/lib.rs                                 | cargo test                      | verified | P1       | AI + maintainers | bun run test:rust       | 2026-04-15    | NewFile creates empty file                           |
| UT-RUST-014     | Unit        | File operations           | execute_new_folder_creates_directory                        | src-tauri/src/lib.rs                                 | cargo test                      | verified | P1       | AI + maintainers | bun run test:rust       | 2026-04-15    | NewFolder creates directory                          |
| UT-STORE-004    | Unit        | Store formatters          | formatSize byte/KB/MB/GB boundaries                         | src/mainview/utils/formatters.ts                     | Vitest                          | verified | P1       | AI + maintainers | bun run test:ts         | 2026-04-15    | 6 boundary cases                                     |
| UT-STORE-005    | Unit        | Store formatters          | formatModified returns — for timestamp 0 and valid dates    | src/mainview/utils/formatters.ts                     | Vitest                          | verified | P1       | AI + maintainers | bun run test:ts         | 2026-04-15    | 3 cases including zero-guard                         |
| UT-FILELIST-001 | Unit        | File list helpers         | validate operation name edge cases                          | src/mainview/utils/fileListViewHelpers.ts            | Vitest                          | verified | P1       | AI + maintainers | bun run test:ts         | 2026-04-15    | 6 cases incl. trim, empty, separators                |
| UT-FILELIST-002 | Unit        | File list helpers         | buildChildPath Windows + POSIX behavior                     | src/mainview/utils/fileListViewHelpers.ts            | Vitest                          | verified | P1       | AI + maintainers | bun run test:ts         | 2026-04-15    | 5 cases incl. trailing sep, empty dir                |
| UT-FILELIST-003 | Unit        | File list helpers         | error feedback message mapping                              | src/mainview/utils/fileListViewHelpers.ts            | Vitest                          | verified | P1       | AI + maintainers | bun run test:ts         | 2026-04-15    | 9 cases incl. fallback and null error                |
| UT-STORE-001    | Unit        | Store behavior            | sort direction toggles and stability                        | src/mainview/utils/fileListStoreHelpers.ts           | Vitest                          | verified | P1       | AI + maintainers | bun run test:ts         | 2026-04-15    | Stable tie order validated for asc/desc              |
| UT-STORE-002    | Unit        | Store behavior            | filter preserves predictable selection                      | src/mainview/utils/fileListStoreHelpers.ts           | Vitest                          | verified | P1       | AI + maintainers | bun run test:ts         | 2026-04-15    | Case-insensitive regex + invalid regex fallback      |
| UT-STORE-003    | Unit        | Store behavior            | keyboard navigation index boundaries                        | src/mainview/utils/fileListStoreHelpers.ts           | Vitest                          | verified | P1       | AI + maintainers | bun run test:ts         | 2026-04-15    | Arrow/Home/End clamping validated                    |
| E2E-OPS-001     | E2E         | File operations UI        | rename flow via context + keyboard                          | tests/e2e/file-operations.spec.ts                    | Playwright                      | verified | P1       | AI + maintainers | bun run test:e2e        | 2026-04-15    | Mocked Tauri runtime with deterministic prompts      |
| E2E-OPS-002     | E2E         | File operations UI        | delete flow with confirm and feedback                       | tests/e2e/file-operations.spec.ts                    | Playwright                      | verified | P1       | AI + maintainers | bun run test:e2e        | 2026-04-15    | Confirm-delete path verified with success feedback   |
| E2E-OPS-003     | E2E         | File operations UI        | create file and folder flow                                 | tests/e2e/file-operations.spec.ts                    | Playwright                      | verified | P1       | AI + maintainers | bun run test:e2e        | 2026-04-15    | Background context menu + creation prompts verified  |
| E2E-OPS-004     | E2E         | File operations UI        | copy/cut/paste conflict rename flow                         | tests/e2e/file-operations.spec.ts                    | Playwright                      | verified | P1       | AI + maintainers | bun run test:e2e        | 2026-04-15    | Auto-rename conflict for copy+cut paste verified     |
| UT-PERSIST-001  | Unit        | Persistence               | workspace snapshot normalization and fallback behavior      | src/mainview/utils/workspaceStoreHelpers.ts          | Vitest                          | verified | P1       | AI + maintainers | bun run test:ts         | 2026-04-23    | 10 cases: defaults, dedupe, active/select fallback, tabViewState normalization, blank-key rejection |
| UT-PERSIST-002  | Unit        | Persistence               | named workspace profile normalization and store operations  | src/mainview/utils/workspaceProfilesHelpers.ts       | Vitest                          | verified | P1       | AI + maintainers | bun run test:ts         | 2026-04-28    | 8 cases: trimmed names, blank rejection, snapshot migration, upsert/delete, alphabetical listing |
| E2E-PERSIST-001 | E2E         | Persistence               | restores open directory tabs and active directory on reload | tests/e2e/workspace-persistence.spec.ts              | Playwright                      | verified | P1       | AI + maintainers | bun run test:e2e        | 2026-04-23    | Preloaded localStorage + mocked Tauri runtime restore flow |
| E2E-PERSIST-002 | E2E         | Persistence               | restores per-tab sort state (sortBy + sortAsc) across reload | tests/e2e/workspace-persistence.spec.ts             | Playwright                      | verified | P1       | AI + maintainers | bun run test:e2e        | 2026-04-23    | Pre-seeds tabViewState with size/desc; asserts sort arrow after reload |
| E2E-PERSIST-003 | E2E         | Persistence               | saves, loads, and deletes workspace profiles from header controls | tests/e2e/workspace-persistence.spec.ts        | Playwright                      | verified | P1       | AI + maintainers | bun run test:e2e        | 2026-05-07    | Full header UI flow: save two profiles, navigate, load, delete, assert localStorage |
| UT-STORE-006    | Unit        | Multi-select              | computeRangeSelection + computeToggleSelection (Shift/Ctrl select) | src/mainview/utils/fileListStoreHelpers.ts     | Vitest                           | verified | P1       | AI + maintainers | bun run test:ts         | 2026-07-17    | 7 cases: ascending/reverse range, single-element range, toggle add/remove/empty/sort |
| E2E-OPS-005     | E2E         | File operations UI        | multi-select: shift range-select, ctrl toggle, and bulk delete | tests/e2e/file-operations.spec.ts              | Playwright                      | verified | P1       | AI + maintainers | bun run test:e2e        | 2026-07-17    | Covers Shift range-select, Ctrl toggle, plain-click collapse, Ctrl/Cmd+A, bulk delete confirm |
| CT-COMP-001     | Component   | Solid components          | isolated interaction tests with solid-testing-library       | src/mainview/components/\*\* (planned)               | solid-testing-library (planned) | planned  | P2       | AI + maintainers | TBD                     | -             | Not yet created                                      |
| IT-IPCFLOW-001  | Integration | Frontend/backend contract | invoke dispatch + mocked backend response                   | src/mainview/\*\* (planned)                          | Vitest + mocks (planned)        | planned  | P2       | AI + maintainers | TBD                     | -             | Not yet created                                      |
| IT-PERSIST-001  | Integration | Persistence               | restore/recovery tests for Stage 4 state                    | src/mainview/state/\*\* (planned)                    | Vitest/Playwright (planned)     | planned  | P2       | AI + maintainers | TBD                     | -             | Not yet created                                      |

## Suite Summary

| Suite              | Layer | Status   | Coverage Snapshot | Command                 | Last Verified |
| ------------------ | ----- | -------- | ----------------- | ----------------------- | ------------- |
| Rust file-op + search tests | Unit  | verified | 32 tests | bun run test:rust       | 2026-07-17    |
| solid-tree tests   | Unit  | verified | 148 tests         | bun run test:solid-tree | 2026-07-17    |
| Root TS unit tests | Unit  | verified | 149 tests         | bun run test:ts         | 2026-07-17    |
| Playwright smoke + file ops + persistence + search + split-pane | E2E   | verified | 22 tests | bun run test:e2e        | 2026-07-17    |
| Full quality gate  | Mixed | verified | 351 total         | bun run test            | 2026-07-17    |

## Backlog By Increment

| Increment   | Scope                        | Current Status | Target Outcome                           |
| ----------- | ---------------------------- | -------------- | ---------------------------------------- |
| Increment 2 | formatSize/formatModified + 6 new Rust op tests | completed      | Verified 2026-04-15                      |
| Increment 3 | FileList helper unit tests   | completed      | Verified 2026-04-15                      |
| Increment 4 | Store behavior unit tests    | completed      | Verified 2026-04-15                      |
| Increment 5 | Playwright file-ops workflow | completed      | Verified 2026-04-15                      |

## Deferred Items

| Item                           | Reason                                       | Revisit Trigger                     |
| ------------------------------ | -------------------------------------------- | ----------------------------------- |
| Multi-engine browser matrix    | Keep E2E runtime fast during MVP1            | CI stabilization for post-MVP1      |
| Cross-platform path E2E matrix | Backend unit tests cover core path logic now | Dedicated cross-platform CI runners |

## Environment Notes

- In this environment, `playwright install chromium` can fail due to `SELF_SIGNED_CERT_IN_CHAIN`.
- Playwright is configured to run against local Edge (`msedge`) channel to avoid CDN browser downloads.

## Conventions

### Test ID format

```
<PREFIX>-<AREA>-<###>
```

**Prefixes**

| Prefix | Layer       |
| ------ | ----------- |
| `UT`   | Unit        |
| `CT`   | Component   |
| `IT`   | Integration |
| `E2E`  | End-to-end  |

**Area codes in use**

| Code       | Scope                              |
| ---------- | ---------------------------------- |
| `RUST`     | Rust backend helpers               |
| `TREE`     | `packages/solid-tree`              |
| `FILELIST` | FileList view helpers              |
| `STORE`    | `fileListStore` reactive state     |
| `UI`       | Workspace shell smoke (Playwright) |
| `OPS`      | File-operation UI flows            |
| `COMP`     | Isolated SolidJS component tests   |
| `IPCFLOW`  | Frontend ↔ backend IPC contract    |
| `PERSIST`  | Stage-4 persistence / recovery     |

**Numbering rules**

- Numbers are three digits, zero-padded: `001`, `002`, …
- Find the highest existing number in the target `<PREFIX>-<AREA>` group and increment by 1.
- **Never reuse a deleted ID.** If a test is removed, leave its number retired and add a brief note in the Deferred Items table.

### Allocating a new ID (step by step)

1. Open this file and search for your `<PREFIX>-<AREA>` prefix.
2. Note the highest number already assigned (e.g., `UT-RUST-008`).
3. Claim the next number (e.g., `UT-RUST-009`) and add a row with `Status = planned`.
4. Fill in Source File, Framework, Priority, and Owner before opening a PR.

### Last Verified update rule

- Update `Last Verified` to `YYYY-MM-DD` only **after running the full test command locally** and seeing the test actually pass.
- Use `-` when a test is `planned`, `in-progress`, or `deferred`.
- Do **not** forward-date or copy a date from another row — each entry must reflect the actual run date.

### Status transitions

```
planned → in-progress → implemented → verified
                                    ↘ deferred
```

| Status          | Meaning                                               |
| --------------- | ----------------------------------------------------- |
| `planned`       | ID reserved, test not yet written                     |
| `in-progress`   | Test is being authored but not merged                 |
| `implemented`   | Test is merged but not yet run against the full suite |
| `verified`      | Test passed in a full `bun run test` run              |
| `deferred`      | Deprioritized; reason recorded in Deferred Items      |

### PR checklist (tests)

Before merging any PR that adds or modifies tests:

- [ ] Run `bun run test` locally — all suites green.
- [ ] Update `Last Verified` date for every row you changed.
- [ ] Set `Status` to `verified` for every test that passed.
- [ ] If a test is removed, move it to the Deferred Items table with the reason.
- [ ] If you introduce a new `AREA` code, add it to the Area codes table above.

---

## Command Reference

- Run all tests: `bun run test`
- Run Rust unit tests: `bun run test:rust`
- Run tree package unit tests: `bun run test:solid-tree`
- Install Playwright browser: `bun run test:e2e:install`
- Run Playwright tests: `bun run test:e2e`
- Run Playwright headed: `bun run test:e2e:headed`
- Run root TypeScript unit tests: `bun run test:ts`
