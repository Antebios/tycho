#!/bin/bash
# One-time local setup for the Linux native harness. Installs nothing into the repository.
set -e
REPO=$(cd "$(dirname "$0")/../.." && pwd)
R=/tmp/tycho-linux-regression
mkdir -p "$R/fakebin" "$R/evidence"
command -v xvfb-run >/dev/null || { echo "xvfb-run is required (xorg-server-xvfb)"; exit 1; }
command -v WebKitWebDriver >/dev/null || { echo "WebKitWebDriver is required (webkit2gtk-4.1)"; exit 1; }
[ -x "$HOME/.cargo/bin/tauri-driver" ] || cargo install tauri-driver --locked
[ -x "$R/venv/bin/python" ] || { python3 -m venv "$R/venv"; "$R/venv/bin/pip" install -q selenium; }
rustc --edition=2021 "$REPO/src-tauri/tests/fixtures/toolbar_process_probe.rs" -o /tmp/toolbar-process-probe
cat > "$R/fakebin/code" <<'SH'
#!/bin/bash
# Fake VS Code launcher: records argv, cwd, and process group, then outlives its parent.
{ echo "ARGS:$*"; echo "PID:$$"; echo "PGID:$(ps -o pgid= -p $$ | tr -d ' ')"; echo "PPID:$PPID"; } > /tmp/tycho-linux-regression/fake-code.log
sleep 45 &
echo "SLEEP:$!" >> /tmp/tycho-linux-regression/fake-code.log
SH
chmod +x "$R/fakebin/code"
echo "Setup complete. Build with: bun run tauri build --no-bundle"
