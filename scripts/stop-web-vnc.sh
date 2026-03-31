#!/usr/bin/env bash
set -euo pipefail

DISPLAY_NUM="${DISPLAY_NUM:-1}"
NOVNC_PORT="${NOVNC_PORT:-6080}"
VNC_PORT="$((5900 + DISPLAY_NUM))"

echo "Stopping vncserver on display :${DISPLAY_NUM}..."
vncserver -kill ":${DISPLAY_NUM}" >/dev/null 2>&1 || true
pkill -f "Xtigervnc.*:${DISPLAY_NUM}" >/dev/null 2>&1 || true

echo "Stopping noVNC proxy on port ${NOVNC_PORT}..."
# Kill by port using fuser or by process name
fuser -k "${NOVNC_PORT}/tcp" >/dev/null 2>&1 || true
# Also try direct process killing
pkill -f "novnc_proxy" >/dev/null 2>&1 || true
pkill -f "websockify" >/dev/null 2>&1 || true

sleep 1

# Verify ports are closed
if ss -ltn 2>/dev/null | grep -q ":${VNC_PORT}"; then
  echo "Warning: VNC port ${VNC_PORT} still listening, forcing kill..."
  fuser -k "${VNC_PORT}/tcp" 2>/dev/null || true
fi

if ss -ltn 2>/dev/null | grep -q ":${NOVNC_PORT}"; then
  echo "Warning: noVNC port ${NOVNC_PORT} still listening, forcing kill..."
  fuser -k "${NOVNC_PORT}/tcp" 2>/dev/null || true
fi

echo "✓ Stopped all VNC services"