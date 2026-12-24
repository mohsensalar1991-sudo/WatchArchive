# AGENTS.md — WatchArchive Agent Instructions

This file is the entry point for coding agents working on WatchArchive. It does not replace existing project rules.

## Mandatory workflow

**Read and follow [`DEVELOPMENT_WORKFLOW.md`](DEVELOPMENT_WORKFLOW.md) for every task.** It defines the permanent branch, backup, pre-release, testing and final-release policy.

Key rules:

- `main` and `stable` are production branches. Do not commit to either directly.
- Start every task on its own `dev/<topic>`, `fix/<topic>` or `chore/<topic>` branch created from `origin/main`.
- Before work starts, ensure the production baseline is protected by an immutable `backup/*` branch or an existing official tag/release.
- Never move, delete or overwrite existing tags, official releases, release assets or `backup/*` branches.
- Do not merge into `main` or update `stable` without explicit owner release approval.
- Publish development stages as new `v<TARGET>-dev.<N>` GitHub Pre-releases with downloadable builds and a clear change summary.
- Run the existing checks before publishing:
  - `node --check core.js`
  - `node --check ui.js`
  - `node --check tests/run-tests.mjs`
  - `python3 -m py_compile poster_app.py`
  - `python3 -m py_compile tests/test_poster_app_behavior.py`
  - `node tests/run-tests.mjs`
  - `python3 tests/test_poster_app_behavior.py`
- Do not weaken or delete existing tests to make a change pass.

## Existing project rules

The following remain authoritative for architecture, behavior and release conventions:

- `README.md` — project overview, setup and test commands
- `manifesto.md` — architecture, engineering principles and regression knowledge
- `regression-checklist.md` — manual regression checks
- `CHANGELOG.md` — versioning and release history

Preserve the local-first, no-build, no-CDN architecture: `core.js` loads before `ui.js`, assets stay under `data/`, and Dexie schema versions remain a full chain. Do not introduce a framework, bundler, package manager or new runtime dependency without a task-specific decision and owner approval.

No production code changes were made when this workflow was established. Changes to the workflow itself follow the same isolated-branch and approval rules.
