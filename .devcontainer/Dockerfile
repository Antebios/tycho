# Use a stable Ubuntu base for better WebKitGTK compatibility
FROM ubuntu:22.04

# Avoid prompts during installation
ENV DEBIAN_FRONTEND=noninteractive

# Install System Dependencies for Tauri, Rust, and XFCE
RUN apt-get update && apt-get install -y \
    curl \
    wget \
    git \
    build-essential \
    libwebkit2gtk-4.1-dev \
    libssl-dev \
    libayatana-appindicator3-dev \
    librsvg2-dev \
    libxdo-dev \
    xfce4 \
    xfce4-goodies \
    tigervnc-standalone-server \
    novnc \
    websockify \
    ca-certificates
    # && apt-get clean
    # && rm -rf /var/lib/apt/lists/*

# Install Rust (Required for Tauri core)
RUN curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh -s -- -y
ENV PATH="/root/.cargo/bin:${PATH}"

# Install Bun (Latest 1.3.xx)
RUN curl -fsSL https://bun.sh/install | bash
ENV PATH="/root/.bun/bin:${PATH}"

# Install Deno (Additional Tauri runtime support)
RUN curl -fsSL https://deno.land/x/install/install.sh | sh
ENV PATH="/root/.deno/bin:${PATH}"

# Setup a workspace
WORKDIR /app

# VNC & Desktop Environment Config
ENV DISPLAY=:1
ENV VNC_RESOLUTION=1280x800

# Create a startup script to launch XFCE and NoVNC
RUN echo "#!/bin/bash\n\
rm -rf /tmp/.X1-lock /tmp/.X11-unix/X1\n\
vncserver :1 -geometry \$VNC_RESOLUTION -depth 24 -SecurityTypes None\n\
/usr/share/novnc/utils/launch.sh --vnc localhost:5901 --listen 6080\n\
" > /usr/local/bin/start-desktop.sh && chmod +x /usr/local/bin/start-desktop.sh

# Expose NoVNC port
EXPOSE 6080
# Expose Vite/Tauri dev port
EXPOSE 1420

# Create a non-root user for development
ARG USERNAME=developer
ARG USER_UID=1000
ARG USER_GID=$USER_UID
RUN groupadd --gid $USER_GID $USERNAME \
    && useradd --uid $USER_UID --gid $USER_GID -m $USERNAME \
    && apt-get update \
    && apt-get install -y sudo \
    && echo $USERNAME ALL=\(root\) NOPASSWD:ALL > /etc/sudoers.d/$USERNAME \
    && chmod 0440 /etc/sudoers.d/$USERNAME
USER $USERNAME

RUN echo "Welcome to the Tauri Development Container! Access the desktop environment via VNC at localhost:6080 or use NoVNC in your browser. Happy coding!"
CMD ["/usr/local/bin/start-desktop.sh"]
