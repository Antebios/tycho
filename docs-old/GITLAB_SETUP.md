# GitLab Project Configuration Guide

This document outlines the recommended GitLab project settings for the Tycho CI/CD pipeline.

## Prerequisites

1. Project must be hosted on GitLab
2. GitLab Runner(s) available (Linux runners for Linux/Windows cross-compile builds)
3. (Optional) Windows runner for native Windows builds

## Step 1: Enable GitLab Features

### CI/CD Settings

Navigate to: **Settings → CI/CD**

#### Shared Runners

- ✅ Enable shared runners (or configure specific runners)

#### Pipeline Settings

- Max pipeline schedule per user: 10
- Keep the latest: 10 pipelines
- Timeout: 3600 seconds (1 hour)

### Security & Compliance

Navigate to: **Settings → Security & Compliance**

#### SAST (Static Application Security Testing)

- ✅ Enable SAST
- ✅ Enable Semgrep (if available)
- ✅ Enable Dependency Scanning
- ✅ Enable Container Scanning (optional)

#### Secret Detection

- ✅ Enable secret detection on push

#### Code Quality Reports

- ✅ Keep disparities at 0

## Step 2: Set Repository Variables

Navigate to: **Settings → CI/CD → Variables**

Add these variables as needed:

```yaml
# Build Configuration
BUILD_ENVIRONMENT: "production"
ARTIFACT_RETENTION_DAYS: "30"

# Notification
SLACK_WEBHOOK_URL: (optional) for notifications
EMAIL_NOTIFICATIONS: "enabled"

# Security Scanning
SEMGREP_TIMEOUT: "300"
DEPENDENCY_CHECK_TIMEOUT: "600"
```

**Important**: Mark sensitive variables as "Masked" and "Protected"

## Step 3: Configure Branch Protection

Navigate to: **Settings → Repository → Protected branches**

### For `main` branch:

- Require approval: ✅ At least 1 approval from code owners
- Dismiss stale reviews: ✅ Enabled
- Require successful pipeline: ✅ All pipelines
- Require branches to be up to date: ✅ Enabled
- Allow force pushed: ❌ Disabled
- Require signed commits: ✅ Enabled (recommended)

### For `develop` branch:

- Require approval: ✅ At least 1 approval
- Require successful pipeline: ✅ All pipelines
- Allow force pushed: ❌ Disabled

## Step 4: Configure Runners (Optional)

If using specific runners instead of shared:

### For Linux Runners:

```bash
gitlab-runner register \
  --url https://gitlab.com/ \
  --registration-token YOUR_TOKEN \
  --executor docker \
  --docker-image oven/bun:latest \
  --description "Linux Build Runner" \
  --tag-list "linux,docker"
```

### For Windows Runners:

```powershell
gitlab-runner.exe register `
  --url https://gitlab.com/ `
  --registration-token YOUR_TOKEN `
  --executor shell `
  --shell powershell `
  --description "Windows Build Runner" `
  --tag-list "windows,shell"
```

Then add tags to `.gitlab-ci.yml`:

```yaml
build:windows:x64:
  tags:
    - windows
    - shell
```

## Step 5: Configure Notifications

Navigate to: **Settings → Integrations**

### For Slack

- Enable Slack notifications
- Set Slack webhook URL
- Configure notification events:
  - ✅ Pipeline events
  - ✅ merge request events
  - ✅ Issue events

### For Email

- Email on pipeline failure: ✅ Enabled
- Email on merge request: ✅ Enabled

## Step 6: Set Up Artifact Management

Navigate to: **Settings → CI/CD → Artifacts**

### Artifact Settings

- Keep artifacts from most recent successful builds: 10
- Artifact expiry: 30 days (see `.gitlab-ci.yml` for override)
- Max artifact size: 1 GB (adjust if needed)

## Step 7: Configure Merge Request Settings

Navigate to: **Settings → Merge requests**

### MR Approvals

- ✅ Enable approvals required
- ✅ Require approval count: 1
- ✅ Require code owner approval
- ✅ Prevent approval from authors

### MR Options

- ✅ Enable "Delete source branch" by default
- ✅ Enable squash on merge
- ✅ Enable fast-forward merge option

## Step 8: Set Up Release Management (Optional)

Navigate to: **Deployments → Releases**

Configure release settings to auto-create releases from tags:

```yaml
release:
  stage: publish
  image: registry.gitlab.com/gitlab-org/release-cli:latest
  script:
    - echo "Creating release for $CI_COMMIT_TAG"
  release:
    tag_name: $CI_COMMIT_TAG
    name: "Release $CI_COMMIT_TAG"
    description: "Version $CI_COMMIT_TAG released on $(date)"
  only:
    - tags
```

## Step 9: Monitor Pipeline Metrics

Navigate to: **Analytics → CI/CD Analytics**

Track:

- ✅ Pipeline success rate
- ✅ Build duration trends
- ✅ Branch health metrics
- ✅ Deployment frequency

## Verification Checklist

- [ ] `.gitlab-ci.yml` is present and valid
- [ ] SAST scanning is enabled
- [ ] Dependency scanning is running
- [ ] Build artifacts are being created
- [ ] Type checking passes on main branch
- [ ] Branch protection rules are enforced
- [ ] Runners are healthy and responsive
- [ ] Notifications are working

## Troubleshooting

### Pipeline Not Running

1. Check: **CI/CD → Pipelines** → Look for error messages
2. Verify: `.gitlab-ci.yml` syntax with `gitlab-lint-cli`
3. Check: Project has runners available

### Build Failures

1. View job logs: Click job name in pipeline view
2. Check: Dependencies are available in runner environment
3. Verify: All required environment variables are set

### SAST Not Reporting

1. Ensure: SAST is enabled in Security & Compliance settings
2. Check: `.semgrep.yml` configuration is valid
3. View: Security → SAST findings

## References

- [GitLab CI/CD Documentation](https://docs.gitlab.com/ee/ci/)
- [GitLab SAST Documentation](https://docs.gitlab.com/ee/user/application_security/sast/)
- [GitLab Runner Installation](https://docs.gitlab.com/runner/install/)
- [Semgrep Rules](https://semgrep.dev/p/)
