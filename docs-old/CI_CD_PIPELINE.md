# GitLab CI/CD Reference for Tycho Project

## Pipeline Overview

This project uses GitLab CI/CD for automated building, testing, code scanning, and semantic versioning.

### Pipeline Stages

1. **version** - GitVersion semantic versioning calculation
2. **check** - TypeScript type checking and linting
3. **build** - Platform-specific builds (Linux, Windows, web)
4. **scan** - Security and code quality scanning
5. **publish** - Artifact publishing and GitLab releases

## Semantic Versioning with GitVersion

This pipeline uses **GitVersion** (v5.12.0) to automatically determine semantic versions based on commit history.

### Version Calculation

- **Major** - Incremented for breaking changes (BREAKING:)
- **Minor** - Incremented for new features (feat:)
- **Patch** - Incremented for bug fixes (fix:)
- **Pre-release** - Added for develop/feature branches

### Version Format

Versions follow **Semantic Versioning 2.0.0**:
```
MAJOR.MINOR.PATCH[+BUILD_METADATA]
```

Examples:
- `v1.0.0` - Release on main
- `v1.1.0-alpha.1` - Pre-release on develop
- `v1.0.1+abc1234f` - Build metadata appended

### GitVersion Configuration

Version strategy is configured in `GitVersion.yml`:
- **main** - Patch version bumps (stable releases)
- **develop** - Minor version bumps (development)
- **feature/** - Minor bumps with pre-release labels
- **alpha/** and **beta/** - Pre-release branches

### Accessing Version Variables

All build jobs receive version information via the `version.env` file:

```bash
# Available variables in build scripts:
SEMANTIC_VERSION    # e.g., "1.2.3"
VERSION_MAJOR       # e.g., "1"
VERSION_MINOR       # e.g., "2"
VERSION_PATCH       # e.g., "3"
VERSION_TAG         # e.g., "v1.2.3"
BUILD_VERSION       # e.g., "1.2.3+abc1234f"
BUILD_METADATA      # Build identification
COMMIT_HASH         # Short commit SHA
```

### Commit Message Conventions

Use conventional commits for automatic version bumping:

```
feat: Add new quick-access shortcuts        # → Minor version bump (1.0 → 1.1)
fix: Correct file path resolution           # → Patch version bump (1.0 → 1.0.1)
BREAKING CHANGE: Change API signature       # → Major version bump (1.0 → 2.0)
chore: Update dependencies                  # → No version bump
```

## Build Artifacts

### Linux Build

- **Path**: `build/linux-x64/`
- **Platforms**: x86_64
- **Output**: Electrobun desktop application for Linux
- **Artifact Name**: `linux-x64-${SEMANTIC_VERSION}`

### Windows Build

- **Path**: `build/windows-x64/`
- **Platforms**: x86_64
- **Output**: Electrobun desktop application for Windows
- **Artifact Name**: `windows-x64-${SEMANTIC_VERSION}`
- **Note**: Built via cross-compilation from Linux

### Web Assets

- **Path**: `dist/`
- **Output**: Vite-bundled web assets
- **Artifact Name**: `web-assets-${SEMANTIC_VERSION}`

### Canary Release

- **Path**: `build/canary/`
- **Output**: Pre-release builds from develop branch
- **Artifact Name**: `canary-${SEMANTIC_VERSION}`

## Code Scanning

### Enabled Scanners

1. **Semgrep SAST** - Static application security testing
   - Security audit checks
   - TypeScript-specific rules
   - Results in `sast-report.json`

2. **Dependency Scanning** - Vulnerable dependency detection
   - Uses `bun audit` for npm/Bun packages
   - Runs on every merge request to main/develop

3. **Type Checking** - TypeScript compiler validation
   - Strict type checking to catch errors early
   - Must pass before build stage

## GitLab Releases

When building on `main` or when a tag is pushed, GitLab automatically creates a release with:

- **Release Name**: `Release v${SEMANTIC_VERSION}`
- **Tag**: `v${SEMANTIC_VERSION}` (auto-created from commit history)
- **Description**: Includes version, build metadata, commit hash, and asset list
- **Assets**: Linked build artifacts for Linux, Windows, and web

### Creating a Release

Releases are automatically created when:
1. Pushing to `main` branch (patch/minor/major based on commits)
2. Pushing a git tag (uses existing tag as version)

To manually create a release:
```bash
git tag v1.2.0
git push origin v1.2.0
```

The pipeline will detect the tag and create a GitLab release.

### Accessing Releases

1. Navigate to **Deployments → Releases**
2. Find release by version number
3. Expand release to view artifacts and changelog
4. Download platform-specific builds

## Accessing Build Artifacts

Artifacts are available from the job pages:

1. Navigate to CI/CD → Pipelines
2. Click the pipeline ID
3. View artifact downloads for each job

**Artifact Retention**: 30 days (configurable)

## Branch Protection Rules

Suggested GitLab branch protection for `main`:

- ✅ Require successful pipeline
- ✅ Require approval from code owners
- ✅ Require pass of security scanning
- ❌ Allow force pushes (disabled)

## Local Development

To replicate the CI pipeline locally:

```bash
# Install dependencies
bun install

# Type checking
bun run typecheck

# Build for Linux
bun run build

# Build canary release
bun run build:canary

# Build web only
bun run build:web
```

## Performance Notes

- **Build Time**: ~5-10 minutes per platform
- **Cache**: Bun lockfile-based caching enabled
- **Parallel Builds**: Linux and Windows builds run in parallel

## Troubleshooting

### Build Failures

**Linux Build Fails**: Check if `build-essential`, `pkg-config`, `libssl-dev` are available
**Windows Build Fails**: Cross-compilation may be skipped; fallback to Windows runner (see below)

### Windows Native Builds

For native Windows builds, configure a Windows runner:

1. Install GitLab Runner on Windows machine
2. Register with Windows shell executor
3. Add `windows` tag to job definition:
   ```yaml
   build:windows:native:
     tags:
       - windows
       - shell
   ```

## Secret Management

To use secrets in pipeline:

```yaml
build:secure:
  script:
    - echo $MY_SECRET_VAR
  variables:
    MY_SECRET_VAR: $SECRET_TOKEN
```

Configure in Project Settings → Variables

## Next Steps

1. **Enable SAST scanning** in Project Settings → Security & Compliance
2. **Configure branch protection** for main/develop branches
3. **Set up notifications** for pipeline failures
4. **Review scanning results** in Security → SAST
