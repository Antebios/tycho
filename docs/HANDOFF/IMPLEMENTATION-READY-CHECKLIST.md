# Implementation Readiness Checklist – Gate for New Phases

Use this checklist to verify readiness before starting MVP2, MVP3, MVP4, or MVP5.

## Phase Entry Criteria

### Prerequisite: Documentation Complete
- [ ] All MVP stage docs exist and are current: `/docs/MVP1/STAGE-{1-4}-*.md`
- [ ] Roadmap is detailed: `/docs/ROADMAP.md`
- [ ] Architecture doc is comprehensive: `/docs/ARCHITECTURE.md`
- [ ] Decision log captures key decisions: `/docs/DECISIONS.md`
- [ ] This handoff folder is complete: `/docs/HANDOFF/`

**Rationale:** Documentation is the contract between phases. Without it, context is lost.

### Prerequisite: Prior Phase Complete
- [ ] All prior MVP deliverables are shipping-ready
- [ ] All tests pass: `bun test` → 100% pass rate
- [ ] TypeScript strict: `bun run build` → 0 errors
- [ ] No critical bugs reported in production

**Rationale:** Partial work creates technical debt and blockers.

### Prerequisite: Team Prepared
- [ ] At least one person can explain the architecture (live)
- [ ] At least one person can debug a failing test (live)
- [ ] Codebase is accessible (clone, install, run in <10 min)
- [ ] CI/CD pipeline is green (no flaky tests)

**Rationale:** Code without people is useless.

## MVP2 Entry Gate

### Product Readiness
- [x] MVP1 is shipping (complete, July 2026)
- [x] MVP2 scope is finalized: menu bar, terminal panel, file-op UX (toasts/undo/trash/conflicts),
      activity history/notification center, customizable activity bar (hide/reorder/icon),
      user-configurable main toolbar, VS Code-style workspace profile management UX (incl.
      export/import), basic per-profile settings, metadata panel, explorer side-panel sections,
      richer configurable status bar, file-tree expand/collapse bug fix, command palette,
      general polish
- [ ] Non-goals are explicitly listed (no plugin host, no VSX extensions, no dual-pane — those are
      later milestones)
- [ ] Success metrics are defined (e.g., "every menu bar item has a working command", "no orphaned
      terminal processes after 100 open/close cycles")

### Code Readiness
- [x] MVP1 codebase compiles with 0 errors, full test suite green
- [ ] Shared command/shortcut registry design sketched before menu bar + command palette work starts
      (avoids repeating the MVP1 mistake of scattering shortcut logic per component)
- [ ] Pty crate selection made (e.g. `portable-pty`) before terminal panel work starts

### Architecture Readiness
- [ ] `WorkspaceProfile` schema extension drafted (`settings`, `favorites`, `recentLocations`)
- [ ] Trash/recycle-bin integration approach chosen (crate vs. per-OS API)

### Documentation Readiness
- [x] MVP2 milestone doc is detailed: `/docs/MVP2/README.md`

**Owner:** Tech Writer / Engineer  
**Deliverable:** `/docs/MVP2/README.md` with full scope, acceptance criteria, risks, deferral

### Resource Readiness
- [ ] 1–2 FTE allocated for MVP2 (8 weeks)
- [ ] Sprint cadence is defined (2-week sprints? continuous?)
- [ ] Code review process is tested (at least one PR merged)
- [ ] Release process is documented

**Rationale:** Code without people is useless.

---

## MVP3 Entry Gate

### Product Readiness
- [ ] MVP1 user feedback collected (real or hypothetical)
- [ ] MVP3 scope is finalized (plugin host, 6 built-in plugins)
- [ ] Non-goals are explicitly listed (no terminal, no advanced git merge yet)
- [ ] Success metrics are defined (e.g., "git plugin loads in <500ms")

**Owner:** Product / Design  
**Effort:** 1–2 days

### Code Readiness
- [ ] Current codebase compiles with 0 errors
- [ ] All 202 tests pass
- [ ] Performance benchmarks established (60 fps baseline)
- [ ] Accessibility baseline confirmed (keyboard nav, screen reader)

**Owner:** Engineering  
**Verification:** Run `bun test && bun run build`

### Architecture Readiness
- [ ] PluginHost API is sketched (can draw on whiteboard)
- [ ] Plugin manifest schema is drafted (JSON schema exists)
- [ ] Plugin loader pseudocode is written (no implementation yet)
- [ ] Compatibility matrix drafted (which VSX plugins we'll support)

**Owner:** Architecture  
**Deliverable:** `/docs/MVP3/PLUGIN-HOST-API-SKETCH.md` (optional, can be in comments)

### Documentation Readiness
- [ ] MVP3 milestone doc is detailed: `/docs/MVP3/README.md`
- [ ] Plugin development guide drafted

**Owner:** Tech Writer / Engineer  
**Deliverable:** `/docs/MVP3/README.md` with >500 words

### Resource Readiness
- [ ] 1–2 FTE allocated for MVP3 (8 weeks)
- [ ] Sprint cadence is defined (2-week sprints? continuous?)
- [ ] Code review process is tested (at least one PR merged)
- [ ] Release process is documented

**Owner:** Project Manager  
**Deliverable:** Project schedule in GitHub/Jira/Notion

---

## MVP4 Entry Gate

(Same structure as MVP3, but for dual-pane + operations queue + search)

### Product Readiness
- [ ] MVP3 is shipping (or very close)
- [ ] User research completed: power users interviewed about workflows
- [ ] MVP4 scope is finalized (dual-pane, operations queue, search, git deepening)
- [ ] Success metrics defined (e.g., "operations queue supports 1000+ files")

### Code Readiness
- [ ] MVP3 codebase compiles with 0 errors
- [ ] All tests pass
- [ ] Plugin system is stable (at least 2 plugins shipped)

### Architecture Readiness
- [ ] Multi-pane layout architecture is designed
- [ ] File operations queue data model is sketched
- [ ] Search/index strategy is documented (ripgrep vs local indexing)
- [ ] Git workflow diagrams are drawn

### Documentation Readiness
- [ ] MVP4 milestone doc: `/docs/MVP4/README.md`
- [ ] Architecture updates for new patterns

### Resource Readiness
- [ ] 1–2 FTE allocated for MVP4 (10 weeks)
- [ ] Team backlog is populated with epics/stories

---

## MVP5 Entry Gate

(Same for devices + remote FS)

### Product Readiness
- [ ] MVP4 is shipping
- [ ] User feedback: "I need USB/SMB/SFTP support"
- [ ] MVP5 scope finalized (devices, SMB, SFTP, future: S3)

### Architecture Readiness
- [ ] FSProvider interface is designed
- [ ] OS-specific device enumeration APIs researched
- [ ] Security model for credential storage determined (OS keychain + encryption)

### Documentation Readiness
- [ ] MVP5 milestone doc: `/docs/MVP5/README.md`

---

## Pre-Sprint Checklist (Every New Milestone)

### Day 1: Alignment
- [ ] Product owner reviews scope with team (1 hour)
- [ ] Architecture owner walks through design (1 hour)
- [ ] Team asks questions and identifies unknowns
- [ ] Unknowns are added to backlog as research tasks

### Day 2: Spike (Optional)
- [ ] 1–2 people spike highest-risk item (1–2 days)
- [ ] Spike results documented in `/docs/researches/%s` (new folder)
- [ ] Risk reduced; go/no-go decision made

### Day 3: Backlog Refinement
- [ ] User stories written (acceptance criteria, done definition)
- [ ] Story pointing (S/M/L or 1–13 Fibonacci)
- [ ] Sprint is planned (8–12 stories per 2-week sprint)
- [ ] Tech tasks identified (infrastructure, testing setup)

### Day 4: Environment Setup
- [ ] Feature branch created: `feature/mvp{N}-{epic-name}`
- [ ] CI/CD is healthy (no failing checks)
- [ ] Team members can pull branch and build in <10 min
- [ ] First test written (TDD-style)

### Day 5: Kickoff
- [ ] Daily standup established (15 min, same time daily)
- [ ] Tech leads on call for questions
- [ ] Progress tracked on board (GitHub Projects or equivalent)

---

## Quality Gates (Before Release)

### Code Quality
- [ ] TypeScript strict: 0 errors
- [ ] Test coverage: >85% for business logic
- [ ] ESLint + Prettier: 0 style issues
- [ ] No redundant comments (code is self-documenting)

**Verification:** `bun test && bun run build && bun run lint`

### Performance
- [ ] Frame rate: 60 fps on typical operations
- [ ] Tree rendering: <16ms per frame (50K+ nodes)
- [ ] File operations: no UI blocking
- [ ] Memory: stable, no leaks (heap profiling)

**Verification:** Chrome DevTools performance tab + custom benchmarks

### Accessibility
- [ ] Keyboard only: all features accessible without mouse
- [ ] Screen reader: tested with NVDA/JAWS/VoiceOver
- [ ] Color contrast: WCAG AA compliant
- [ ] Tab order: logical and predictable

**Verification:** axe DevTools + manual testing

### Cross-Platform
- [ ] Linux: tested on Ubuntu latest
- [ ] Windows: tested on Windows 11 (or latest)
- [ ] macOS: tested on latest major version

**Verification:** Run builds on all three platforms

### Documentation
- [ ] README: 5-minute dev setup works
- [ ] API docs: all public functions documented
- [ ] Migration guide: if state schema changed
- [ ] CHANGELOG: entry for this release

**Verification:** Follow README steps; generate docs

### User Testing (Recommended)
- [ ] Ask 3–5 real users to try new feature
- [ ] Collect feedback: what worked? what was confusing?
- [ ] Fix top 3 blockers before release
- [ ] Document user feedback in `/docs/researches`

**Verification:** Feedback session notes + follow-up action items

---

## Release Checklist (Before Going Live)

### 1. Build & Test
- [ ] `bun test` → all 200+ tests pass
- [ ] `bun run build` → 0 TypeScript errors
- [ ] `bun run tauri build` → binaries produced
  - Windows: `dist/Tycho Setup 1.0.0.exe`
  - macOS: `dist/Tycho.app.tar.gz`
  - Linux: `dist/tycho-tauri_1.0.0_amd64.AppImage`

### 2. Smoke Tests
- [ ] Windows binary: runs, opens file tree, can navigate
- [ ] macOS binary: runs, no permission prompts, basic operations work
- [ ] Linux binary: runs, AppImage works, can install to system

### 3. Documentation
- [ ] Release notes drafted (what's new, what's fixed, what's coming)
- [ ] CHANGELOG updated
- [ ] Migration guide added (if applicable)
- [ ] README updated (if new CLI flags or features)

### 4. Version Bump
- [ ] Semantic versioning applied (1.0.0 → 1.1.0 or 2.0.0)
- [ ] Git tag created (v1.1.0)
- [ ] Version updated in:
  - `Cargo.toml`: `version = "1.1.0"`
  - `package.json`: `"version": "1.1.0"`
  - `src-tauri/tauri.conf.json`: `"version": "1.1.0"`

### 5. Git & Artifacts
- [ ] Branch merged to main
- [ ] CI passed (all checks green)
- [ ] Release artifacts uploaded (GitHub Releases or S3)
- [ ] SHA256 checksums generated and signed (future)

### 6. Communication
- [ ] Release notes posted (GitHub, Discord, email)
- [ ] Users notified (if applicable)
- [ ] Social media update (if public)

### 7. Monitoring
- [ ] Error tracking enabled (Sentry or equivalent, future)
- [ ] Analytics enabled (usage trends, crash analysis)
- [ ] Postmortem plan: if critical bug found, how do we hotfix?

---

## Sign-Off Template

When a phase is ready to start, copy and fill out:

```markdown
## MVP3 Readiness Sign-Off

Date: [TODAY]  
Released By: [NAME]  
Documentation Complete: ✅
Code Quality Verified: ✅
Team Trained: ✅
Resources Allocated: ✅

### Known Risks
- [Risk 1 and mitigation]
- [Risk 2 and mitigation]

### Success Criteria
- [Metric 1: definition]
- [Metric 2: definition]

**GO / NO-GO: [GO / WAIT]**

*In case of NO-GO, explain blockers and target unblock date.*
```

---

**Last Updated:** April 13, 2026  
**For:** Gate-checking before MVP3, MVP4, MVP5 start  
**Maintained By:** Richard (Tycho core team)  
**Review Cycle:** Per milestone
