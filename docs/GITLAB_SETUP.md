# GitLab Setup — Runners (Home Lab)

## Purpose

Tycho is hosted on a **private, self-hosted GitLab instance**
(`gitlab.cosmiklab.com`) running in the user's home lab — not gitlab.com.
This doc covers registering the GitLab Runners the pipeline in
[`.gitlab-ci.yml`](../.gitlab-ci.yml) needs. See
[`docs/CI_CD_PIPELINE.md`](CI_CD_PIPELINE.md) for what the pipeline actually
does.

## Existing: Docker-capable Linux runner (tag `docker`)

A Docker-capable Linux runner is already registered and tagged `docker` —
used by the `test:frontend` and `build:linux` jobs (which run the
`node:22` and `archlinux:latest` images respectively). No action needed
unless the tag on that runner ever changes; if it does, update the `tags:`
list in `.gitlab-ci.yml` to match.

To confirm the runner and its tags from the GitLab UI:
**Project → Settings → CI/CD → Runners**, or instance-wide at
**Admin Area → CI/CD → Runners** if you have admin access.

## Not yet created: Windows 11 runner (tag `windows`)

The `build:windows` job in `.gitlab-ci.yml` assumes a runner tagged `windows`
that doesn't exist yet. Steps to create it on a Windows 11 machine in your
home lab:

Install Node.js 22.12+ for the frontend toolchain and ensure the runner
service can find it on `PATH`.

### 1. Install GitLab Runner on the Windows 11 machine

Download and install `gitlab-runner.exe` (64-bit) from GitLab's official
releases, e.g. via PowerShell (adjust the destination folder as you like):

```powershell
New-Item -Path 'C:\GitLab-Runner' -ItemType Directory -Force
Invoke-WebRequest -Uri "https://gitlab-runner-downloads.s3.amazonaws.com/latest/binaries/gitlab-runner-windows-amd64.exe" -OutFile "C:\GitLab-Runner\gitlab-runner.exe"
cd C:\GitLab-Runner
.\gitlab-runner.exe install
.\gitlab-runner.exe start
```

### 2. Register the runner against your instance

You'll need a registration token from **your project (or group/instance) →
Settings → CI/CD → Runners → "New project runner"** on
`gitlab.cosmiklab.com`.

```powershell
.\gitlab-runner.exe register `
  --url "https://gitlab.cosmiklab.com" `
  --registration-token "<paste-token-here>" `
  --executor "shell" `
  --shell "powershell" `
  --tag-list "windows" `
  --description "windows11-home-lab"
```

Use the **shell executor** (not Docker) since there's no practical Windows
container base image that already has the MSVC toolchain + WebView2 the
Tauri Windows build needs — running directly on the Windows 11 host is
simpler here.

### 3. One-time prerequisites on the runner machine

The `build:windows` job in `.gitlab-ci.yml` will install Rust (rustup) and
Bun itself if they're missing, but it's faster (and more reliable across
runs) to pre-install these once on the runner machine instead of reinstalling
on every manual pipeline run:

- **Rust (MSVC target)**: install via [rustup](https://rustup.rs/), accept
  the default `x86_64-pc-windows-msvc` host triple.
- **Visual Studio Build Tools**: the MSVC linker Tauri/Rust need on Windows.
  Install the "Desktop development with C++" workload from the
  [Build Tools for Visual Studio](https://visualstudio.microsoft.com/downloads/#build-tools-for-visual-studio-2022)
  installer.
- **Bun**: install via `irm bun.sh/install.ps1 | iex` (PowerShell).
- **WebView2 runtime**: ships with Windows 11 by default — no action needed
  unless this is a stripped-down Windows Server image instead of a real
  Windows 11 desktop install.

After pre-installing these, the job's `before_script` checks
(`Get-Command rustup`/`Get-Command bun`) will just skip reinstalling them.

### 4. Verify

Back on `gitlab.cosmiklab.com`: **Project → Settings → CI/CD → Runners**
should now show the new runner (green/online dot) with the `windows` tag.
Once visible, the `build:windows` job will run automatically in pipelines after
`test:frontend` and the GitVersion job succeed.

## Triggering a pipeline run

Normal GitLab pipeline events run the frontend checks and Linux build
automatically. To start a pipeline explicitly from the GitLab UI:

1. **CI/CD → Pipelines → Run pipeline** (choose the branch to build).
2. Wait for `test:frontend` to pass.
3. `build:linux` starts automatically. Click the "▶" play icon next to
   `build:windows` when its runner is available and a Windows build is wanted.
4. Once a build job finishes, download its artifacts from the job's page
   (top-right "Download" button) or from the pipeline's artifacts list. The
   installer and artifact archive names include the generated GitVersion
   SemVer.
