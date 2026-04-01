# Tauri 2.0 + Bun + SolidJS Development Environment

This project provides a complete, isolated development environment for building Tauri 2.0 applications with a Bun and SolidJS frontend. It includes a built-in virtual desktop (XFCE4 + NoVNC) to view and interact with the GUI from your browser.

---

## 🚀 Option 1: Running the Dev Container (Recommended)

This is the easiest method if you are using VS Code. It automatically handles extensions, runtimes, and the virtual desktop.

### Prerequisites

- **Visual Studio Code**
- **Docker Desktop** (or Docker Engine on Linux)
- VS Code Extension: **Dev Containers** (`ms-vscode-remote.remote-containers`)

### Steps

1. Open the project folder in VS Code.
2. Press `Ctrl+Shift+P` (or `Cmd+Shift+P` on Mac) to open the Command Palette.
3. Type and select: **Dev Containers: Reopen in Container**.
4. VS Code will build the image and connect. This may take a few minutes on the first run.
5. To view your Tauri application, open your web browser and go to: `http://localhost:6080` (Password: `vscode`).
6. In the VS Code terminal, run your app:
   ```
   bun tauri dev
   ```

---

## 🐳 Option 2: Building & Running with the Dockerfile

If you prefer to run the environment as a standalone container without VS Code, or if you are deploying it to a remote cluster, follow these steps.

### Building the Image

From the root of your project (where the `Dockerfile` is located), run:

```bash
docker build -t tauri-dev-env .
```

### Run the Docker Container

To run the container and access the GUI, you must map the VNC and Tauri development ports.

Standard Run Command:

```bash
docker run -d \
  -p 6080:6080 \
  -p 1420:1420 \
  --name tauri-dev \
  tauri-dev-env
```

### Advanced Run (with Hardware Acceleration)

On your Arch Linux machine with a GPU, use this to prevent "choppy" UI rendering in the WebKit view:

```bash
docker run -d \
  --device /dev/dri:/dev/dri \
  -p 6080:6080 \
  -p 1420:1420 \
  --name tauri-dev \
  tauri-dev-env
```

## Summary of Commands

Once inside the container (via VS Code or docker exec), use these commands to manage your project:

| Task                 | Command                  |
| -------------------- | ------------------------ |
| Install Dependencies | `bun install`            |
| Start Dev Server     | `bun tauri dev`          |
| Build Desktop App    | `bun tauri build`        |
| Add Rust Crate       | `cargo add <crate_name>` |
| Check Environment    | `bun tauri info`         |

### 💡 Troubleshooting Tip

If you are on Windows and the browser at `localhost:6080` won't connect:

- Ensure Docker Desktop is set to "Use the WSL 2 based engine."
- Check if another service is occupying port 6080 (common with some proxy tools).
