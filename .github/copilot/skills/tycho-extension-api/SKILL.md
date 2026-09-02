---
name: tycho-extension-api
description: Deferred Tycho MVP3 extension-runtime guidance using `@codingame/monaco-vscode-api` (real `vscode.*` API), VS Code extension manifests/lifecycle, and Tauri bridge integration via workspace filesystem and commands. Use only for explicitly authorized extension-platform tasks.
---

# Tycho Extension API Skill

Use this skill for explicitly requested executable plugin/extension work in
MVP3 and later.

Do not treat this as active MVP2 scope. MVP2 supports declarative color,
file-icon, and product-icon theme packs only; it never executes extension code.
Consult `docs/THEMING.md` for that delivered boundary. Do not begin the MVP3
runtime unless the user explicitly requests it.

## Use This Skill When

- Implementing extension runtime or loader behavior
- Adding support for `vscode.*` namespaces
- Creating built-in extensions for Tycho
- Bridging `workspace.fs` and command execution to Tauri
- Evaluating extension compatibility risks

## Core Direction

Tycho uses `@codingame/monaco-vscode-api` for VS Code API compatibility.

- Use standard extension manifests (`package.json`)
- Use real activation lifecycle (`activate(context: vscode.ExtensionContext)`)
- Avoid designing a custom plugin host API unless explicitly requested

## Required References

- `docs/MVP3/README.md`
- `docs/STATUS.md`
- `docs/THEMING.md`
- `docs/DECISIONS.md` (ADR-006, ADR-012)
- `docs/ARCHITECTURE.md`

## Integration Principles

1. Keep extension APIs aligned with supported `vscode.*` surface.
2. Bridge filesystem and OS operations through explicit Tauri IPC.
3. Keep unsupported VS Code APIs clearly documented.
4. Use allowlisted extension capabilities for safety.
5. Preserve the delivered MVP1 shell and MVP2 file-manager behavior.

## Extension Authoring Expectations

- Standard VS Code contribution points where supported
- Command registration via `vscode.commands.registerCommand`
- Cleanup via `context.subscriptions`
- Typed, explicit interactions with workspace/file APIs

## Risk Checks

- API surface mismatch between extension expectation and supported namespaces
- Performance overhead from IPC-heavy extension operations
- Security exposure from over-broad extension permissions
- Version lag between VS Code API updates and runtime support

## Verification Checklist

- `bun run build` passes
- Extension activation/deactivation path works reliably
- Unsupported APIs fail clearly and safely
- Docs updated when compatibility surface changes
