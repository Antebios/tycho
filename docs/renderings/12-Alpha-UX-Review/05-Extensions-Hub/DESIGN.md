# 05 Extensions Hub

**Purpose:** make extensibility discoverable the way VS Code users expect,
without weakening Tycho's declarative-theme and Lua capability boundaries.

## What Exists Today

**Settings → Extensions** already installs, lists, and removes declarative
color, file-icon, and product-icon themes from a local `.vsix` or the opt-in
Open VSX browser. It also installs, enables, reloads, and removes local Lua
packages, edits the personal `init.lua`, and grants or revokes `ProcessRun`.

## Proposal

- Add **Extensions** to the Activity Bar in the Primary dock. The list offers
  search, filter chips (Installed, Themes, Icon themes, Lua, Open VSX), and
  grouped results.
- Details open in the Secondary dock: theme contributions with swatches,
  Apply, Disable, and Uninstall; Lua contributions, requested capabilities,
  and the local approval decision.
- Settings keeps configuration: the registry URL, the Open VSX opt-in, and
  advanced options.

## Badge Vocabulary

| Badge | Meaning |
| --- | --- |
| Declarative | Supplies color, file-icon, or product-icon themes that Tycho can import. |
| Active | Its theme is applied in the current profile. |
| Installed | Already installed; shown in browse results. |
| Lua | A personal script or local Lua package. |
| Enabled | Loaded after explicit local enablement. |
| ProcessRun needs approval | Requests a capability that is not yet granted for this profile. |
| Needs code runtime — MVP3 bridge | Has no contribution Tycho can use until the curated VS Code bridge exists. |

## Boundaries Kept

- ADR-017: Tycho never runs extension code, imports only theme
  contributions, and contacts Open VSX only after the user opts in; the
  `offline` state shows that default.
- ADR-026: Lua capability approval is local to the profile and package and is
  never exported.
- Package names in the renders are illustrative fixtures, not endorsements or
  compatibility claims.

## States

`installed`, `browse`, `theme`, `lua`, and `offline`; each also supports
`platform=linux`.
