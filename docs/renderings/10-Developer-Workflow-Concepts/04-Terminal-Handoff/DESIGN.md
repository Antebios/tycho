# Terminal Handoff

## Intent

Keep a developer aware of an existing terminal session without consuming a
permanent editor-height panel. The compact footprint exposes session identity,
running state, current directory, and a path mismatch only. It never reads,
parses, or summarizes terminal input or output.

## States

- **Collapsed:** terminal session exists and remains active while the lister
  owns the main workspace.
- **Expanded:** the existing terminal view returns with no new lister state.
- **Mismatch:** terminal CWD and focused lister path differ. The UI labels the
  mismatch and offers an explicit new-terminal-at-focused-folder action.
- **Narrow:** preserve the session label and expandable action; reduce
  secondary status details before clipping the path.

## Ownership

`terminalStore` remains the owner of terminal session lifecycle. Directory
tabs and lister controllers remain path owners. Opening a terminal at the
focused path is an explicit user request, not a background synchronization
mechanism. Existing terminal CWD must not be inferred from output, commands,
or terminal screen content.

## Accessibility

The footprint is a labelled status/control region. Expand and collapse preserve
focus, and Escape collapses only the expanded terminal surface. A mismatch is
textual as well as visual. The proposed `New here` action must disclose whether
it opens a new terminal or changes an existing terminal; this rendering selects
the safer new-session behavior.
