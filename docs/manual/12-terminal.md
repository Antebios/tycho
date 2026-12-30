# Terminal

Tycho embeds a real terminal in the bottom panel. `` Ctrl+` `` shows and
focuses it, or hides it when it is already showing; **New Terminal** opens
another. `Ctrl+J` shows and hides the whole bottom panel, even when the
terminal has focus. It does not send a newline to the shell. No shell starts
until you first open the Terminal.

On Windows, the built-in terminal profiles are PowerShell and Command Prompt.
On macOS and Linux, Tycho uses the platform's default shell. You can add and
select terminal profiles in **Settings → Terminal**. A new terminal starts in
the active file lister's directory. Terminal tabs remain alive while you switch
modules, and closing a tab ends that terminal process.

By default, closing the last terminal tab also closes the Terminal panel. Turn
off **Settings → Terminal → Close Terminal panel when the last tab closes** to
keep the empty panel open instead.

The terminal uses your theme's palette, so it stays visually consistent when you
switch themes.

When a terminal command changes a directory currently displayed in a file
lister, that visible lister updates automatically after a short debounce. The
terminal does not have to be in the same panel or parse the command: Tycho
observes the displayed directory itself. Changing directory with `cd` does not
navigate or retarget a file lister.

**Link terminal and folder tabs** is off by default. The built-in terminal
sessions currently don't provide a verified two-way directory and readiness
channel, so pairing is unavailable. Tycho explains this in the terminal and
does not type commands into your shell.
