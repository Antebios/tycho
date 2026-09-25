# Tycho Manual Publishing Guide

`USER-MANUAL.md` is the publishable source for Tycho's user documentation. It
is bundled into the desktop app at build time and must contain only current,
user-facing behavior.

## Writing Conventions

- Address the reader as "you". Describe what the app does, not how it is built.
- Document only behavior available in the current build. Keep planned work in
  `ROADMAP.md` or an implementation plan.
- Use the UI's labels verbatim, such as **Toggle Primary Side Bar**.
- Write shortcuts as `Ctrl+Shift+P`. On macOS, `Ctrl` means `Cmd` unless stated
  otherwise.
- Do not leave TODOs, open questions, contributor instructions, or release
  planning in `USER-MANUAL.md`; track them here or in the applicable plan.
- Keep level-two headings stable. The in-app Help index derives topic IDs and
  navigation from them.

## Current Publishing Targets

1. Bundle the single Markdown source in Tycho's searchable Help dialog.
2. Reuse the same source in the dockable Help module.
3. Keep external references in the app-owned curated link catalog rather than
   embedding arbitrary web navigation in Markdown.
4. Consider a generated documentation site only after the bundled experience
   and release process stabilize.

## Future Site Navigation

If the manual is later split for a documentation site, preserve this order:

```yaml
nav:
  - Home: index.md
  - Getting Started: manual/getting-started.md
  - Tour of the Interface: manual/interface.md
  - Navigating: manual/navigating.md
  - Tabs and Split Panes: manual/tabs-and-panes.md
  - Selecting Files: manual/selecting.md
  - View Modes: manual/view-modes.md
  - Working with Files: manual/file-operations.md
  - Drag and Drop: manual/drag-and-drop.md
  - Finding Things: manual/search.md
  - Preview and Metadata: manual/preview-and-metadata.md
  - Terminal: manual/terminal.md
  - Commands and Menus: manual/commands.md
  - Customizing the Layout: manual/customizing.md
  - Appearance and Themes: manual/appearance.md
  - Extensions: manual/extensions.md
  - Profiles: manual/profiles.md
  - Activity History: manual/activity-history.md
  - Keyboard Reference: manual/keyboard.md
  - Platform Notes: manual/platform-notes.md
  - Glossary: manual/glossary.md
```

## Open Publishing Questions

1. Where should a future web manual be hosted?
2. Does a web manual need versioned documentation for each tagged release?
3. Should screenshots be added, and what reproducible theme, window size, and
   sample-directory convention should they use?