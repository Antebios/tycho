# Appearance and Themes

Built-in themes:

- **Dense Power User**
- **Tycho Light**
- **Matte Black**
- **System** — follows your OS light/dark preference and reacts live

**Select Next Color Theme** cycles through them. **Open Appearance Settings**
opens the full picker.

## Theme packs

Tycho loads data-only theme packs from local files. They contain color tokens
only — no executable code.

## Extension-contributed themes

The Appearance pickers also include supported color themes, file icon themes,
and product icon themes contributed by installed extensions. Once you
[install a theme extension](16-extensions.md), Tycho applies its first available contribution
of each kind and leaves the selected themes available in the corresponding
Appearance pickers.

## Omarchy sync

On systems running Omarchy, Tycho watches the active theme and follows it live,
read-only. **Refresh External Theme** forces a re-read. If a theme file is
malformed, Tycho keeps the last good palette rather than falling back to
something jarring.
