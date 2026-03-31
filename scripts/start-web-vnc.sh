#!/usr/bin/env bash
set -euo pipefail

DISPLAY_NUM="${DISPLAY_NUM:-1}"
VNC_PORT="$((5900 + DISPLAY_NUM))"
NOVNC_PORT="${NOVNC_PORT:-6080}"
GEOMETRY="${VNC_GEOMETRY:-1280x800}"
VNC_PASSWORD="${VNC_PASSWORD:-devpass}"

if ! command -v vncserver >/dev/null 2>&1; then
  echo "vncserver is not installed. Install with: sudo apt-get install -y tigervnc-standalone-server"
  exit 1
fi

if ! command -v /usr/share/novnc/utils/novnc_proxy >/dev/null 2>&1; then
  echo "noVNC proxy is missing. Install with: sudo apt-get install -y novnc websockify"
  exit 1
fi

if ! command -v startxfce4 >/dev/null 2>&1; then
  echo "XFCE4 desktop is not installed. Install with: sudo apt-get install -y xfce4 xfce4-goodies"
  exit 1
fi

# Create VNC startup script
mkdir -p "$HOME/.vnc"
cat > "$HOME/.vnc/xstartup" <<'XSTARTUP_EOF'
#!/bin/sh
unset SESSION_MANAGER
unset DBUS_SESSION_BUS_ADDRESS
export XDG_SESSION_TYPE=x11
exec startxfce4
XSTARTUP_EOF
chmod +x "$HOME/.vnc/xstartup"

# Create VNC password if it doesn't exist
if [ ! -f "$HOME/.vnc/passwd" ]; then
  echo "Creating VNC password file"
  mkdir -p "$HOME/.vnc"
  printf "%s\n" "$VNC_PASSWORD" | vncpasswd -f > "$HOME/.vnc/passwd"
  chmod 600 "$HOME/.vnc/passwd"
fi

# Check if vncserver is already running for this display
if ss -ltn | grep -q ":${VNC_PORT} "; then
  echo "vncserver already listening on :${VNC_PORT}"
else
  echo "Starting vncserver on display :${DISPLAY_NUM}"
  # Kill existing instance and start fresh
  vncserver -kill ":${DISPLAY_NUM}" >/dev/null 2>&1 || true
  pkill -f "Xtigervnc.*:${DISPLAY_NUM}" >/dev/null 2>&1 || true
  sleep 1
  
  # Start vncserver with XFCE4 desktop
  # Note: vncserver wrapper may report errors in WSL, but Xtigervnc may still start
  # So we ignore the exit code and check if the port is actually listening
  vncserver ":${DISPLAY_NUM}" -localhost yes -geometry "$GEOMETRY" -depth 24 -nolisten unix &>/dev/null || true
  
  # Wait longer for server to fully bind
  sleep 5
  
  # Check multiple times with multiple detection methods
  port_found=0
  for i in {1..5}; do
    if ss -ltn 2>/dev/null | grep -q ":${VNC_PORT}" || \
       netstat -ltn 2>/dev/null | grep -q ":${VNC_PORT}" || \
       grep -q "Listening for VNC" "$HOME/.vnc/COMP0013766.localdomain:${DISPLAY_NUM}.log" 2>/dev/null; then
      port_found=1
      break
    fi
    if [ $i -lt 5 ]; then
      sleep 1
    fi
  done
  
  if [ $port_found -eq 0 ]; then
    echo "Failed to start vncserver on port ${VNC_PORT}"
    echo "Last 30 lines of log:"
    tail -n 30 "$HOME/.vnc/COMP0013766.localdomain:${DISPLAY_NUM}.log" 2>/dev/null || echo "No log file found"
    exit 1
  fi
  echo "✓ vncserver started successfully on port ${VNC_PORT}"
fi

# Start noVNC proxy
if pgrep -f "novnc.*:${NOVNC_PORT}" >/dev/null 2>&1 || pgrep -f "websockify.*:${NOVNC_PORT}" >/dev/null 2>&1; then
  echo "noVNC/websockify already listening on :${NOVNC_PORT}"
else
  echo "Starting noVNC proxy"
  nohup /usr/share/novnc/utils/novnc_proxy --listen "$NOVNC_PORT" --vnc "localhost:${VNC_PORT}" >/tmp/novnc.log 2>&1 &
  disown || true
  sleep 1
fi

echo ""
echo "✓ VNC server and noVNC proxy started successfully"
echo ""
echo "noVNC URL: http://127.0.0.1:${NOVNC_PORT}/vnc.html"
echo "VNC display: :${DISPLAY_NUM} (localhost:${VNC_PORT})"
echo "VNC password: ${VNC_PASSWORD}"
echo ""
echo "If accessing from Windows browser, also try: http://localhost:${NOVNC_PORT}/vnc.html"