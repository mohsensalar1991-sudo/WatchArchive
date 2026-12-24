# WatchArchive — Permanent Development and Release Workflow

**Status:** Active  
**Established:** 2026-12-24  
**Baseline production version:** `v4.19.4` (`466a1a076d4afab1adbbe9df5007bf4c515bc078`)  
**Applies to:** Every future change in this repository

This document is the permanent development and release policy for WatchArchive. It supplements, and does not replace, `README.md`, `manifesto.md`, `regression-checklist.md` and `CHANGELOG.md`. Existing architecture, local-first/no-build delivery, test commands, semantic versioning and release conventions remain in force.

The rules below are mandatory unless the repository owner gives an explicit instruction that overrides them for a particular task.

---

## 1. Branches and responsibilities

| Ref | Role | Who may update it |
|---|---|---|
| `main` | Production source of truth; default branch | Only during an approved final release |
| `stable` | Mirror of the latest official release, preserving the project's existing release convention | Only during an approved final release, moved to the same commit as `main` |
| `backup/*` | Immutable recovery points | Created before work starts; never moved, rewritten or deleted |
| `dev/<topic>` | Feature development | The development branch for one feature task |
| `fix/<topic>` | Bug-fix development | The development branch for one fix task |
| `chore/<topic>` | Documentation, tests, tooling or workflow changes | The development branch for one maintenance task |
| `release/<version>` | Optional short-lived branch for final release preparation only | Created from the approved development branch after explicit release approval |

There is no permanently open `develop` branch. WatchArchive is a small, owner-maintained project; one isolated branch per work item is simpler and keeps each change independently reviewable and revertible.

**Production branches are `main` and `stable`.** Neither branch is used for day-to-day work. A development branch is never merged into `main` or `stable` until the owner explicitly approves the final release.

---

## 2. Backup and recovery

### 2.1 Immutable recovery points

The following recovery points exist and must never be deleted or force-updated:

- `backup/pre-workflow-v4.19.4` — branch at commit `466a1a076d4afab1adbbe9df5007bf4c515bc078`, created before this workflow was established.
- Existing release tags and GitHub Releases, from `v4.16.4` through `v4.19.4`, and every future official tag.
- Existing release assets, including `WatchArchive-PosterApp-v4.19.4.exe`.

Existing tags, releases, release notes and release assets are append-only. Never retag, delete, or re-upload an existing stable release asset.

### 2.2 Before starting any task

1. Fetch remote refs and confirm the production baseline:
   - `main` and `stable` point to the expected official release commit.
   - No uncommitted changes are present in the working tree.
2. Confirm the latest official release tag points to that commit.
3. If the production commit is not already protected by an official tag/release **or** an immutable `backup/*` branch, create a recovery branch from it and push it:
   - Name: `backup/pre-<short-topic>-v<base-version>`
   - Example: `backup/pre-export-fix-v4.19.4`
4. Only after the recovery point exists, create the development branch from `origin/main`.

The current `backup/pre-workflow-v4.19.4` branch satisfies this requirement for work based on `v4.19.4`.

### 2.3 Safe rollback

- **Abandon a task:** leave or delete its development branch; `main`, `stable`, tags and releases are untouched.
- **Recover the production baseline:** check out the relevant `backup/*` branch or official tag. Do not reset `main`.
- **Undo a released change:** create a new `fix/<topic>` branch from `main`, revert the bad change with a normal revert commit, test it, and release it through the normal approval process. Never rewrite published history or move a released tag.
- **Recover the desktop utility baseline:** use the immutable release asset or rebuild from the official tag with the pinned workflow.

---

## 3. Isolated development

1. Create a task branch from `origin/main`:
   - Feature: `dev/<short-kebab-topic>`
   - Bug fix: `fix/<short-kebab-topic>`
   - Docs/tests/tooling/workflow: `chore/<short-kebab-topic>`
2. One branch represents one task. Do not reuse a merged branch for a later task.
3. Do not commit directly to `main` or `stable`.
4. Do not merge a development branch into `main`, open a non-draft production merge, or update `stable` without explicit release approval.
5. Rebase or merge `origin/main` into the development branch when needed to stay current. Force-push is allowed only on a private development branch, using `--force-with-lease`; never on `main`, `stable`, `backup/*` or a published pre-release tag.
6. Keep commits small and purposeful. Use clear English imperative messages matching the existing history, for example:
   - `Fix backup checksum validation for actors`
   - `Add actor lookup index`
   - `Update poster build workflow`
7. Do not add commit signatures, tool attributions or secret values. Never commit API keys, `.env` files, downloaded posters or build outputs.

---

## 4. Testing during development

### 4.1 Existing checks

Preserve the project's existing tooling. The standard checks are:

```bash
node --check core.js
node --check ui.js
node --check tests/run-tests.mjs
python3 -m py_compile poster_app.py
python3 -m py_compile tests/test_poster_app_behavior.py
node tests/run-tests.mjs
python3 tests/test_poster_app_behavior.py
```

The `Tests` GitHub Actions workflow (`.github/workflows/tests.yml`) runs these checks for pushes to `main` and development branches (`dev/**`, `fix/**`, `chore/**`, `release/**`) and can be run manually with `workflow_dispatch`.

### 4.2 Development expectations

- Run the relevant checks after every meaningful change and before every push.
- Add or update tests for changed behavior, following the project's existing test-first/regression-test conventions where practical.
- Do not weaken or delete existing tests to make a change pass.
- The Node harness currently exercises `core.js` with stubs; changes to `ui.js`, browser behavior or real Dexie behavior must also be covered by the manual checks in `regression-checklist.md` or by new tests appropriate to the change.
- No new framework, bundler, package manager or runtime dependency should be introduced unless the task requires it and the owner approves it.

### 4.3 Approval gate

Development, testing, review and correction may continue indefinitely on the development branch. **A development branch is not approved for production merely because tests pass or a pre-release exists.** The owner must explicitly state that the final result is approved for release.

---

## 5. Testable builds and pre-releases

After each meaningful development stage, create a downloadable build for testing while keeping production untouched.

### 5.1 Naming

Use a new immutable pre-release tag for every published iteration:

```text
v<TARGET_VERSION>-dev.<N>
```

Examples: `v4.20.0-dev.1`, `v4.20.0-dev.2`, `v4.19.5-dev.1`.

- `<TARGET_VERSION>` is the intended final semantic version.
- `<N>` starts at 1 and increments for every published iteration.
- Never reuse, move or overwrite a pre-release tag. Corrections get a new number.
- Pre-release tags are for development builds only; official releases use plain `vX.Y.Z`.

### 5.2 What to publish

GitHub Pre-releases are the default delivery mechanism when the repository supports them:

1. Mark the GitHub Release as **Pre-release**.
2. Build from the exact development branch commit; record the branch, commit SHA and pre-release tag.
3. Include a clearly marked description:
   - `DEVELOPMENT PRE-RELEASE — not approved for production`
   - target version and pre-release number
   - base official version
   - summary of changes
   - tests run and their result
   - known limitations or feedback requested
   - direct download links
4. Downloadable content:
   - **Web application:** there is no build step. The GitHub source archive (`.zip`/`.tar.gz`) for the pre-release tag is the downloadable web build. It contains `index.html`, `core.js`, `ui.js`, `style.css` and `data/`.
   - **Python poster utility:** when the change affects `poster_app.py` or its packaging, the existing `Build poster_app EXE` workflow attaches the versioned Windows EXE to the release on `release: published`. Verify the asset exists before reporting the build as available.
5. If the Windows EXE workflow did not attach an asset, provide the Actions run artifact or another clearly labeled downloadable ZIP/artifact. Do not publish a production release as a fallback.

### 5.3 Version identity in development

For a pre-release, keep the application's version metadata self-consistent:

- The pre-release tag identifies the build.
- Set `APP_VERSION` and the first-line version comments in `index.html`, `style.css`, `ui.js` and `poster_app.py` consistently when preparing a build that needs an in-app version identity. The existing version-sync test must pass.
- Do not update the official `CHANGELOG.md` release row, `stable`, or the official release notes until final release approval; keep a short pre-release change list in the pre-release body instead.

### 5.4 Reporting a pre-release

After publishing, report to the owner:

- direct GitHub Pre-release link,
- direct download link(s) for the source ZIP and Windows EXE if present,
- commit SHA and branch,
- brief summary of changes,
- test status and any known limitations.

### 5.5 If pre-releases are unavailable

Use the closest equivalent that does not touch production: a GitHub Actions artifact, a versioned ZIP attached to the workflow run, or a new versioned file in the shared `freemilk-uploads` repository. Label it as a development build and keep the same tag/version/summary discipline.

---

## 6. Final release — only after explicit owner approval

When the owner explicitly approves the final result for release, perform the following in order:

1. **Confirm the approval and scope.** Identify the exact development branch and pre-release/commit approved. If anything is ambiguous, ask before merging.
2. **Synchronize with production.** Ensure the approved branch contains the current `origin/main` or is otherwise intentionally based on it. Resolve conflicts on the development branch, not on `main`.
3. **Run final tests.** Run the complete existing checks plus any task-specific tests and required manual regression items. Record the results.
4. **Prepare release metadata** following existing conventions:
   - Set the final `APP_VERSION` and `APP_BUILD_DATE`.
   - Synchronize first-line version comments in `index.html`, `style.css`, `ui.js` and `poster_app.py`.
   - Update `CHANGELOG.md` with the release row and test checklist.
   - Add the new clause/section to `manifesto.md` and `regression-checklist.md` when the existing release convention requires it.
   - Update `README.md` stable version/release information.
   - Confirm tests that assert version/build metadata still pass.
5. **Merge into `main` only after approval.** Use a normal merge (or the repository's chosen PR merge method); never force-push `main`. The approved development branch may be merged after final tests pass.
6. **Run tests on the merged `main` commit.** Confirm CI is green on that exact commit.
7. **Create the official release.** Create the immutable tag `vX.Y.Z` and a GitHub Release marked as a normal release (not pre-release). Let the existing `Build poster_app EXE` workflow attach `WatchArchive-PosterApp-vX.Y.Z.exe` when applicable. Verify the release assets.
8. **Update `stable`.** Only now move `stable` to the same approved production commit as `main`, preserving the project's stable-branch convention. Never use `stable` as a development branch.
9. **Verify consistency.** Confirm `main`, `stable` and the official tag point to the intended commit; release assets are present; no old release or tag was overwritten.
10. **Report** the release tag, commit, asset links and test status to the owner.

If a release defect is found after publication, do not edit or re-upload the old stable release. Fix it on a new development branch and publish a new patch release through this same workflow.

---

## 7. Documentation and repository rules

- This policy is permanent and applies to every future task.
- `AGENTS.md` is the entry point for coding agents and references this policy.
- Existing project rules remain in force: `README.md`, `manifesto.md`, `regression-checklist.md` and `CHANGELOG.md`. Do not replace them with this policy.
- Any change to this workflow itself follows the same isolated-branch and approval rules (`chore/<topic>`).
- Keep the production branches and release history auditable: no force pushes, no tag movement, no deleted releases, no silent rewrites of published history.
- Do not deploy to a live site, publish a package, or update a public download outside the GitHub Release/pre-release process without explicit approval.

---

## 8. Quick checklist

### Before starting a task

- [ ] Fetch remote refs and confirm `main`, `stable` and latest official tag.
- [ ] Confirm/create an immutable `backup/*` recovery ref for the production baseline.
- [ ] Create `dev/...`, `fix/...` or `chore/...` from `origin/main`.
- [ ] Do not modify `main` or `stable`.

### Before publishing a pre-release

- [ ] Changes are committed and pushed on the development branch.
- [ ] Relevant tests pass.
- [ ] A new `v<TARGET>-dev.<N>` tag points at the tested commit.
- [ ] GitHub Pre-release is marked as pre-release and includes source archive and, where applicable, the versioned EXE asset.
- [ ] Summary, commit SHA, download links and known limitations are reported.
- [ ] Production branches remain untouched.

### Before and during final release

- [ ] Owner explicitly approved this exact result for release.
- [ ] Final tests pass on the approved and merged commit.
- [ ] `APP_VERSION`, version comments, changelog, manifesto/regression checklist and README are updated per existing conventions.
- [ ] Merge to `main` is complete; no force push.
- [ ] Official tag `vX.Y.Z` and non-pre-release GitHub Release created with assets.
- [ ] `stable` points to the same approved commit.
- [ ] Old releases and tags remain intact.

---

## 9. Current workflow setup record

- Production baseline at establishment: `v4.19.4`, commit `466a1a076d4afab1adbbe9df5007bf4c515bc078`.
- Recovery branch created: `backup/pre-workflow-v4.19.4`.
- Workflow-establishment branch: `chore/development-workflow`.
- Application source code was not changed while establishing this policy.
