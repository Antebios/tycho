# Tycho Quick Start – 5-Minute Setup

## Prerequisites

- **Bun** 1.0+ (install from [bun.sh](https://bun.sh))
- **Rust** 1.70+ (install from [rustup.rs](https://rustup.rs))
- **OS:** Linux, macOS, or Windows
- **Hardware:** 2GB RAM, 500MB free disk space

## Step 1: Clone the Repository

```bash
git clone https://github.com/yourusername/tycho-tauri.git
cd tycho-tauri
```

## Step 2: Install Dependencies

```bash
bun install
```

**Expected output:**
```
✔ Saved lockfile bun.lockb
installed 47 packages
```

## Step 3: Start Development Server

```bash
bun run tauri dev
```

**Expected output:**
```
> tauri dev
INFO  [tauri] Starting development server on http://localhost:1420
INFO  [tauri] Waiting for dev server to start...
INFO  [tauri] Window created successfully
```

A desktop window should open showing Tycho's shell with an empty file tree (no workspace loaded yet).

## Step 4: Open a File Directory

1. **In the file tree panel (left sidebar):** Click the root icon/folder
2. **Enter a path:** Type `/home/yourusername/Projects` (or any directory)
3. **Press Enter:** The tree loads and displays files/folders

Alternatively, expand "Pinned" in the tree to find quick access directories.

## Next Steps

### Explore the UI

- **Left Panel:** File tree (folders and files)
- **Center Panel:** File list (details view)
- **Top Tabs:** Multiple open directories
- **Bottom:** Status bar (free space, selection info)
- **Activity Bar (far left):** Toggle sidebar views (file tree, search, git)

### Try Keyboard Navigation

- **Arrow Up/Down:** Navigate tree
- **Arrow Right:** Expand folder
- **Arrow Left:** Collapse folder
- **Enter:** Open file/folder (depends on app context)
- **Space:** Select item
- **Ctrl+A:** Select all

### Run Tests

```bash
bun test
```

**Expected output:**
```
✓ packages/solid-tree/src/tree.test.ts (148 tests) 1234.5ms
✓ src/stores.test.ts (42 tests) 567.8ms
----  ✓ 190 tests completed in 1.8s
```

### Build for Production

```bash
bun run tauri build
```

**Output location:**
- **Windows:** `src-tauri/target/release/tycho-tauri.exe`
- **macOS:** `src-tauri/target/release/app/build/Tycho.app`
- **Linux:** `src-tauri/target/release/tycho-tauri`

## Troubleshooting

### Issue: `error: Rust compiler not found`
**Solution:**
```bash
rustup update
```

### Issue: Tauri dev server won't start
**Solution:**
1. Kill any existing process on port 1420: `lsof -ti:1420 | xargs kill -9`
2. Clear Vite cache: `rm -rf node_modules/.vite`
3. Run `bun run tauri dev` again

### Issue: File tree is slow or empty
**Solution:**
1. Open the browser console (F12)
2. Check for errors in the Network or Console tab
3. Ensure the path you entered exists: `ls /your/path`
4. Restart dev server: `bun run tauri dev`

### Issue: `bun: command not found`
**Solution:**
```bash
curl https://bun.sh/install | bash
export PATH="$HOME/.bun/bin:$PATH"  # Add to ~/.bashrc or ~/.zshrc
```

## Next: Read the Documentation

After you've got the dev server running:

1. **[Architecture Overview](ARCHITECTURE.md)** – How Tycho is structured
2. **[MVP1 Documentation](MVP1/)** – What's been built and how
3. **[Roadmap](ROADMAP.md)** – What's planned next

## Ask for Help

- **TypeScript error?** Run `bun run build` to see all type errors
- **Test failure?** Run `bun test -- --bail` to stop at first failure
- **Git workflow?** See [CONTRIBUTING.md](CONTRIBUTING.md)

---

**Setup Time:** ~5 minutes  
**Disk Space Used:** ~200MB (node_modules + Rust build)  
**Next Step:** Explore the file tree and read [MVP1/ docs](MVP1/)
