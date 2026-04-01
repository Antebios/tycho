# WSL GUI Access via Browser-Based VNC

## Overview

This guide documents how to set up browser-accessible GUI for Electrobun application development in WSL (Windows Subsystem for Linux). This allows you to run and view your Electrobun GUI app directly in a web browser without needing a separate VNC client.

## Prerequisites

- WSL 2 with Ubuntu 24.04 LTS (or similar Debian-based distribution)
- WSLg enabled (default in WSL 2)
- `sudo` access for package installation

## Installation Steps

### 1. Install Required Packages

Install the VNC server, display sharing utility, and noVNC web client:

```bash
sudo apt-get update
sudo apt-get install -y tigervnc-standalone-server novnc websockify xfce4 xfce4-goodies
```

**Package breakdown:**
- `tigervnc-standalone-server`: Provides `vncserver` for running a full VNC desktop environment
- `novnc`: Web-based VNC client interface
- `websockify`: WebSocket-to-TCP proxy (required by noVNC)
- `xfce4` + `xfce4-goodies`: Lightweight desktop environment (optional, but useful for full GUI testing)

### 2. Verify Installation

Confirm the tools are accessible:

```bash
which vncserver
which novnc_proxy
```

Both should return paths without errors.

## Helper Scripts

Two helper scripts are included to automate the VNC setup:

### `scripts/start-web-vnc.sh`

Starts a full XFCE4 desktop environment accessible via browser:

```bash
./scripts/start-web-vnc.sh
```

This script:
1. Creates a VNC password file (`~/.vnc/passwd`)
2. Generates an `xstartup` script to launch XFCE4 on VNC startup
3. Starts `vncserver` with XFCE4 desktop on display `:1` (port `5901`)
4. Launches noVNC proxy on port `6080`
5. Validates that both services are running

### `scripts/stop-web-vnc.sh`

Cleanly stops all VNC services:

```bash
./scripts/stop-web-vnc.sh
```

This script:
1. Kills the vncserver process
2. Stops the noVNC proxy
3. Frees up ports `5901` and `6080`

## Usage

### Start VNC and noVNC Services

Run the start helper script:

```bash
./scripts/start-web-vnc.sh
```

**Output example:**
```
Starting vncserver on display :1
✓ vncserver started successfully on port 5901
Starting noVNC proxy

✓ VNC server and noVNC proxy started successfully

noVNC URL: http://127.0.0.1:6080/vnc.html
VNC display: :1 (localhost:5901)
VNC password: devpass

If accessing from Windows browser, also try: http://localhost:6080/vnc.html
```

### Access the GUI in Your Browser

Open your web browser and navigate to one of these URLs:

- **From WSL terminal:** `http://127.0.0.1:6080/vnc.html`
- **From Windows host browser:** `http://localhost:6080/vnc.html`

You should see the XFCE4 desktop with:
- Taskbar at the bottom
- Application menu (right-click on desktop)
- Ability to open terminals and launch applications

### Launch Your Electrobun Application

Once you see the desktop in the browser:

1. **Open a terminal** by:
   - Right-clicking on the desktop → "Open Terminal Here"
   - Or clicking the terminal icon in the taskbar

2. **Navigate to your project:**
   ```bash
   cd ~/dev/tycho
   ```

3. **Install dependencies** (if not done):
   ```bash
   bun install
   ```

4. **Start your application:**
   ```bash
   bun run dev
   ```

Your Electrobun application window will appear on the desktop within the VNC viewer, and you can interact with it just like a native application.

### Stop VNC and noVNC Services

When done, stop the services:

```bash
./scripts/stop-web-vnc.sh
```

## Configuration

### Custom Display Number

By default, VNC runs on display `:1` (port `5901`) and noVNC on port `6080`. To use different values:

```bash
DISPLAY_NUM=2 NOVNC_PORT=6081 ./scripts/start-web-vnc.sh
```

This would create a VNC display `:2` on port `5902` with noVNC on port `6081`.

### Custom Resolution

Set the `VNC_GEOMETRY` environment variable:

```bash
VNC_GEOMETRY=1920x1080 ./scripts/start-web-vnc.sh
```

Default is `1280x800`.

### Custom VNC Password

Set the `VNC_PASSWORD` environment variable:

```bash
VNC_PASSWORD=mypassword ./scripts/start-web-vnc.sh
```

Default is `devpass`. The password is stored in `~/.vnc/passwd`.

## Troubleshooting

### "vncserver: /usr/bin/Xtigervnc did not start up" (but it actually did)

In WSL, the `vncserver` wrapper script sometimes reports failure even though `Xtigervnc` successfully started and is listening on the port. The helper scripts handle this by verifying the port is actually listening (via `ss`, `netstat`, or checking the log file) rather than trusting the wrapper's exit code.

If you see this error but the helper script still succeeds, no action is needed.

### Cannot connect to VNC server

**Symptom:** Browser shows "Connection refused"

**Solutions:**

1. **Verify vncserver is running:**
   ```bash
   ss -ltn | grep 5901
   ```
   Should show a listening socket on port `5901`.

2. **Check the vncserver log:**
   ```bash
   tail -n 50 ~/.vnc/COMP0013766.localdomain:1.log
   ```
   Look for "Listening for VNC connections" message.

3. **Restart the VNC service:**
   ```bash
   ./scripts/stop-web-vnc.sh
   ./scripts/start-web-vnc.sh
   ```

4. **Check for port conflicts:**
   ```bash
   ss -ltn | grep -E '5901|6080'
   ```
   If ports are in use by other processes, either close them or use custom ports with the environment variables.

### Cannot stop VNC service (port still listening)

**Symptom:** After running `stop-web-vnc.sh`, the port is still open

**Solution:** The updated stop script uses `fuser -k` to force-kill processes by port. If it still doesn't work:

```bash
# Manually kill by port
sudo fuser -k 5901/tcp
sudo fuser -k 6080/tcp
```

### noVNC page loads but shows "Connection refused" after clicking Connect

**Symptom:** noVNC client appears but cannot connect to VNC server

**Solution:** Verify both services are running:

```bash
ps aux | grep -i vnc
ss -ltn | grep -E '5901|6080'
```

If vncserver isn't running, restart it:
```bash
./scripts/stop-web-vnc.sh
./scripts/start-web-vnc.sh
```

### Desktop is slow or laggy

This is normal over WSL's network bridge. To improve performance:

1. Reduce the noVNC window size or full-screen resolution
2. Adjust noVNC settings (right-click in viewer → Settings)
3. Close resource-intensive applications on the desktop
4. Consider using native WSL GUI tools when possible

## Advanced: Adding a VNC Password

By default, the setup uses `SecurityTypes None` for localhost-only access. To add password protection for added security:

```bash
vncpasswd -f > ~/.vnc/passwd
chmod 600 ~/.vnc/passwd
```

Then modify the start script to include the password file. See the TigerVNC documentation for details.

## Architecture

The WSL GUI access setup uses this flow:

```
XFCE4 Desktop (started by vncserver)
         ↓
   vncserver (Xtigervnc process)
         ↓
   VNC port 5901 (localhost)
         ↓
   WebSocket proxy (port 6080)
         ↓
   noVNC web client
         ↓
   Browser (Windows or WSL)
```

### Components

- **vncserver:** Launches a TigerVNC X server with XFCE4 desktop environment on display `:1`
- **Xtigervnc:** The actual X server process that handles VNC connections
- **WebSocket proxy:** Translates VNC protocol to WebSocket for browser compatibility
- **noVNC:** Lightweight web-based VNC client (JavaScript)

### Desktop Environment

The XFCE4 desktop launches automatically when vncserver starts, via the `~/.vnc/xstartup` startup script. The script sets up the X environment and runs `startxfce4`.

## Clean Up

To remove all related packages (if no longer needed):

```bash
sudo apt-get remove -y tigervnc-standalone-server novnc websockify
sudo apt-get autoremove -y
```

To remove only the helper scripts:

```bash
rm scripts/start-web-vnc.sh scripts/stop-web-vnc.sh
```

## References

- [TigerVNC Documentation](https://tigervnc.org/)
- [noVNC GitHub](https://github.com/novnc/noVNC)
- [WebSockify Documentation](https://github.com/novnc/websockify)
- [WSL Display Server (WSLg)](https://github.com/microsoft/wslg)
