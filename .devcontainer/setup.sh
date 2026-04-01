#!/bin/bash
set -e

# Update and install Tauri 2.0 system dependencies
sudo apt-get update && sudo apt-get install -y \
    libwebkit2gtk-4.1-dev \
    build-essential \
    curl \
    wget \
    file \
    libxdo-dev \
    libssl-dev \
    libayatana-appindicator3-dev \
    librsvg2-dev

# Install Deno (Optional runtime)
curl -fsSL https://deno.land/x/install/install.sh | sh

# Install Tauri CLI v2 globally via Bun
bun add -g @tauri-apps/cli@next
