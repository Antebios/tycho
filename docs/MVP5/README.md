# MVP5: Remote & Device Support

**Status:** 📋 PLANNED  
**Estimated Timeline:** 8 weeks (Q4 2026+)  
**Entry Criteria:** MVP4 complete; not met yet

## Goals

1. **Support local USB devices, network shares, and cloud storage**
2. **Abstract file system operations** via pluggable FS providers
3. **Enable seamless browsing** across multiple storage backends

## Architecture: File System Provider Interface

Abstract interface that all storage backends implement.

```typescript
interface FSProvider {
  name: string;                               // "local" | "sftp" | "smb" | "s3"
  canHandle(path: string): boolean;
  
  // Core operations (all async)
  list(path: string): Promise<FileEntry[]>;
  stat(path: string): Promise<FileMetadata>;
  read(path: string): Promise<Buffer>;
  write(path: string, data: Buffer): Promise<void>;
  delete(path: string): Promise<void>;
  mkdir(path: string): Promise<void>;
  
  // Watching & events
  watch(path: string): AsyncIterable<FileChangeEvent>;
  
  // Metadata
  getSpaceInfo(path: string): Promise<{ free: number; total: number }>;
  getPermissions(path: string): Promise<FilePermissions>;
}
```

## Scope

### Device Enumeration (Windows, Linux, macOS)

**Windows:**
- Drive letters (C:, D:, E:, etc.)
- Mount points (network drives, USB)
- Detected via WMI or Win32 API

**Linux:**
- /mnt mounts
- /media USB devices
- Detected via /proc/mounts or udev

**macOS:**
- /Volumes mounts
- External drives and USB
- Detected via fsutil or diskutil

**UI:** Sidebar "Devices" section with:
- Detection in real-time
- Mount/unmount actions
- Free space percentage
- Auto-refresh on connect/disconnect

### Network Share Browser (SMB/CIFS)

**Features:**
- Broadcast discovery (find shares on local network)
- Manual entry (IP address or hostname)
- Credential storage (secure keychain integration)
- Automatic reconnect on app restart

**UI:** Network sidebar with:
- List of discovered servers
- Share list per server
- Mount/unmount buttons
- Credentials manager

### SFTP Provider (Optional but Recommended)

**Features:**
- Connect to remote servers via SSH
- Browse remote directories
- Upload/download files with progress
- Public key or password auth
- Connection pooling (reuse connections)

**Credentials:** Stored in OS keychain (macOS Keychain, Windows DPAPI, Linux Secret Service).

### Cloud Storage (Future, Post-MVP5)

- Google Drive
- OneDrive
- Dropbox
- AWS S3
- (each as separate plugin or provider)
- Cloud sync-status badges in the file list (mirrors the Files app showing
  OneDrive/Google Drive sync icons: synced, syncing, pending, error) —
  once a cloud provider is implemented, its sync state should surface as
  a badge in the file list using the same badge-rendering mechanism as
  the existing git status badges (MVP1 tree / MVP3 Git Lens plugin), not
  a new one-off UI.

## Provider Registry

Plugins and built-in providers register themselves:

```typescript
PluginHost.registerProvider(provider: FSProvider): void;
```

FileTree and FileListView query providers by path:
- `/local/home/user/` → LocalProvider
- `/mnt/usb/` → LocalProvider
- `/smb/192.168.1.100/share/` → SMBProvider
- `/sftp/example.com/home/user/` → SFTPProvider

Path scheme determines which provider handles the operation.

## Acceptance Criteria

- ✅ Device sidebar shows all discovered devices
- ✅ Can browse USB drives and mounted volumes
- ✅ Drives appear/disappear in real-time
- ✅ Network share discovery works (SMB broadcast)
- ✅ SFTP connections are stable and fast
- ✅ Credentials stored securely in OS keychain
- ✅ Path format is uniform across platforms
- ✅ Network errors handled gracefully (timeout, auth failure)

## Known Risks

### Risk: Cross-Platform Device APIs
Device enumeration is fragmented across Windows/macOS/Linux.  
**Mitigation:** Implement OS-specific code; test thoroughly on all platforms.

### Risk: Network Latency
Browsing network shares or remote directories is slow (100–500ms).  
**Mitigation:** Cache directory listings; implement timeouts; show loading indicators.

### Risk: Credential Security
Storing passwords/keys requires secure handling.  
**Mitigation:** Use OS keychains; never log credentials; support key-based auth.

## Acceptance Metrics

- Usability: Seamless switching between local/USB/network files
- Performance: Remote directory listing <500ms
- Reliability: Network errors don't crash app
- Security: Credentials never logged or exposed

---

**MVP5 is the final milestone for cross-platform file system abstraction. Future work expands on provider ecosystem.**

---

**Delivered By:** Richard (Tycho core team)  
**Last Updated:** April 13, 2026
