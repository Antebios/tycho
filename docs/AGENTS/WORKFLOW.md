# Change workflow

1. Check the working tree and preserve existing changes. Identify the
   relevant contract through the [task index](README.md). Ask before
   changing architecture, stack or milestone boundaries.
2. Keep the change small. Update the affected manual topic, regression
   checks or technical contract alongside the behavior it describes.
3. Use the [smallest relevant checks](../SCRIPT-COMMANDS.md). Prefer
   headless checks for UI behavior and follow the [desktop protocol](CODING-GUARDRAILS.md#interactive-desktop-validation)
   when platform evidence is necessary.
4. Report what changed, validation, risks and open items. Record acceptance
   once in the owning tracker. Replace obsolete status rather than appending
   a session log. Retire finished plans per [history](../HISTORY.md).

The owner handles commits and pushes.
