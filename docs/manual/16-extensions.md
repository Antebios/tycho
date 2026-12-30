# Extensions

Tycho can install declarative VS Code-compatible theme extensions. These can
contribute color themes, file icon themes, and product icon themes. Tycho does
not run JavaScript or native code from these packages. A theme cannot
add commands or access your files. Local Lua scripts and packages are
separate; see [Commands and Menus](13-commands-and-menus.md) for
their permissions and approval prompts.

## Install from a `.vsix` file

1. Open **Settings** with `Ctrl+,` and select **Extensions**.
2. Choose the option to import a `.vsix` file.
3. Select a theme or icon-theme extension.

Tycho validates the archive before installing it. It rejects unsafe paths,
symlinks, oversized or suspiciously compressed content, and unsupported file
types. A successfully installed extension appears in the installed-extension
list and its available themes appear under **Appearance**. Tycho immediately
applies the first contributed color, file-icon, and product-icon themes and
confirms the themes it applied in the install message.

## Browse Open VSX

Online extension browsing is off by default. To enable it:

1. Open **Settings → Extensions**.
2. Turn on **Enable extension browsing**.
3. Leave **Registry origin** set to `https://open-vsx.org` unless you operate a
  compatible registry yourself.
4. Choose an **Extension category**, enter a name or publisher, and select
  **Search**.
5. Select **Install** for the extension you want.

Tycho shows whether it is downloading or registering the extension. When the
install completes, it automatically applies the first contributed color, file
icon, and product icon themes it finds. You can switch to any other installed
theme later in **Settings → Appearance**.

Search requests and metadata stay at the configured registry origin. The
official Open VSX registry may redirect the archive download to its official
artifact host. HTTPS is required except when using a local loopback registry.

## Uninstall an extension

Open **Settings → Extensions**, find the extension under the installed list,
and select **Uninstall**. This removes the installed extension and its theme
choices. If its file or product icon theme was active, Tycho switches that icon
slot to **None** rather than retaining a broken selection.
