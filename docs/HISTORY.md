# Documentation history

Keep current contracts, decisions and reusable checks in the active tree.
Before retiring an execution plan, move unresolved work to a named tracker,
preserve unique evidence and correct inbound links. Only retire material
already recoverable in Git. Do not create an archive or restore a retired
file unless it becomes a maintained reference again.

To recover detail, run `git log --all -- path/to/file.md`, then
`git show <revision>:path/to/file.md` at a revision where it existed.
Use the parent of a deletion commit to see the last tracked version.

## December 2026 consolidation

- Retired the seven MVP1 stage files, old issue drafts and checklists.
  [MVP1](MVP1/README.md) and [MVP2](MVP2/README.md) keep the milestone
  record. [Roadmap](ROADMAP.md) owns future work.
- Retired the accepted Keybinding Service and Pane Action Bar plans.
  See ADR-030 and the ADR-027 amendments in [decisions](DECISIONS.md),
  the [keymaps](manual/19-keyboard-reference.md), [pane commands](manual/04-tabs-and-split-panes.md#pane-action-bar)
  and [Windows/Linux results](MANUAL-TESTING.md#alpha-ux-november-26-pass).
  [Alpha UX](PLANS/ALPHA-UX-REVIEW.md) stays open for R16 and R18.
- Retired Performance and Scalability Hardening after Omarchy acceptance.
  The [architecture](ARCHITECTURE.md) retains the windowing contract;
  [large-folder checks](MANUAL-TESTING.md#workspace-and-workflow-checks)
  remain reusable. Separate platform retests are not closed.
- Consolidated old project/current-state briefings, root scratch notes,
  setup snapshots and validation logs into the [task index](AGENTS/README.md),
  [status](STATUS.md), [handoff](HANDOFF/SESSION-RESUME.md) and owning guides.
  The former single-file user manual now points to [shared topics](manual/index.md).

## Earlier retirements

- **July-August 2026:** baseline reports, old test tracker, icon theme and
  File Lister plans and phase runbooks. See [theming](THEMING.md), ADR-017
  and ADR-018. Lister enhancements require new scope.
- **September-October:** in-app Help, saved tab groups, marquee selection,
  Alpha UX P0/P1 (including path row and Manage), and Linux regression.
  See ADR-022/023/025/027/029, the manual and [Linux harness](../scripts/linux-native-harness/README.md).
- **November:** pane controller, folder sizes, dates and Activity Bar groups
  (R20, R17 and R19). See [regression checks](MANUAL-TESTING.md#alpha-ux-p2-pane-keyboard-folder-sizes-and-activity-bar-groups).
