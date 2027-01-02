# Slate Forge Web development handoff

Read [AGENTS.md](../AGENTS.md) for active repository directions. Keep this handoff focused on current state and durable setup. Record releases in dated evidence and update the current release reference here.

## Current state

Matrix-scoped GA 1.0.0 was accepted and published December 10, 2026. The current planned milestone is a coordinated Web and self-hosted Server launch in Q1 2027, contingent on feature completeness, security assurance, failure recovery and final interface refinement. Follow the [current roadmap](ROADMAP.md#release-priorities); do not treat the target as release authorization. The approved Settings, ribbon modes, first run and Backstage refresh is complete. Iian confirmed the #102 File placement on his iPhone. The release record describes its separate browser coverage. See [GA acceptance](GA_ACCEPTANCE.md), [project status](PROJECT_STATUS.md) and [UI ownership](SETTINGS.md).

- The most recent verified Web deployment at <https://slate-web.iiankehn.com/> is the full-template-editor hotfix ([#119](https://github.com/iiankehn/slate-forge-web/pull/119)), source `d2c90ef865172cd2ae4437bb4b736c6cb7cb800d`. The [Pages promotion, deployment and live verification run](https://github.com/iiankehn/slate-forge-web/actions/runs/50731138340) succeeded. The earlier build **20261218-0550.428** from source `a396b132a7bffd3e55c86424518a1d95d1160024` remains documented in the [redaction bar release](RELEASE_2026_12_18_REDACTION_BAR.md). The [one-action redaction](RELEASE_2026_12_18_APPLY_TEXT_REDACTION.md), [license disclosure](LICENSE_DISCLOSURE.md#verified-publication) and [phone File placement](RELEASE_2026_12_13_PHONE_FILE.md) retain their earlier evidence.
- Develop from current `origin/main` in [iiankehn/slate-forge-web](https://github.com/iiankehn/slate-forge-web). #104 added automatic change-aware verification. Check current PRs, runs and GitHub Releases before starting or shipping. See [lane policy and measured timings](GITHUB_VERIFICATION.md) and [promotion rules](RELEASE_PIPELINE.md).
- Use the hosted workspace. DEV/Windows boot repair is deferred. Consult the [roadmap](ROADMAP.md) for deferred compatibility, and [release records](RELEASE_BATCH.md) for historical checkpoints and diagnostics.

## 3. Tools and installation inventory

Provision Bash, Git, ripgrep, Python 3, Node 24.x and bundled npm, GitHub CLI, curl and CA certificates. Follow `.nvmrc` and `package.json`. Use approved installation mechanisms and preserve configured CA/proxy settings. If nvm is available, use `nvm install 24` and `nvm use 24`.

Run `npm ci` with dev dependencies when provisioning. Keep the lockfile. Avoid global Playwright, dependency updates and local test/build commands during setup. The semantic model is under `assets/semantic` and OCR data comes from locked npm dependencies.

GitHub supplies pinned Playwright and browser libraries, LibreOffice Writer, Python PyMuPDF and lxml, Liberation/Carlito fonts and pinned Pages actions. The [CI workflow](../.github/workflows/ci.yml) and [Office workflow](../.github/workflows/office-probes.yml) own exact versions and installation. Office probes use `/usr/bin/python3` to resolve Ubuntu packages.

Use the Start Feature Work, Slate Forge Release and Slate Forge Storage Checks skills when available, subject to the current solo and GitHub-owned rules. The [Cloudflare security-audit skill](https://github.com/cloudflare/security-audit-skill) can provide focused guidance. Use the supported installer and verified upstream source if needed. A full audit or agent fleet requires separate direction.

## Start or resume safely

Discover the checkout and inspect status, branch, remote and divergence from `origin/main`. Fast-forward a suitable clean branch with `git merge --ff-only origin/main`. Use an isolated worktree if pending work needs preservation. Clone the canonical HTTPS repository if absent. Old UI and reflection worktrees are preserved checkpoints. See the [original transfer record](https://github.com/iiankehn/slate-forge-web/blob/24da613398bccee2d89e44ea3e58290681a9e65f/docs/DEV_HANDOFF.md#2-exact-transfer-state).

Use `gh auth status` and approved credential setup. A connected GitHub app can read job logs and may manage PRs. Verify write, merge and workflow dispatch access independently as needed. Keep secrets out of logs, commands and Git.

For a requested preview of an accepted artifact, `node scripts/serve-dist.mjs` serves `http://127.0.0.1:4173/slate-forge-web/` without building. Use supported forwarding, honor browser policy and stop the server afterward.

## Architecture and files to know

| Area | Main entry points |
| --- | --- |
| UI / writing | `app.mjs`, `dist/index.html`, `src/editor-extensions.mjs`, `src/writing-*`, `src/app-menus.mjs` |
| Sections / measured output | `src/sections.mjs`, `src/section-output.mjs`, `src/pagination.mjs`; `src/live-pagination.mjs` is the separate live-editing path |
| Word | `src/docx-export.mjs`, `src/docx-import.mjs`, `src/docx-sections.mjs`, native drawings and review modules |
| ODT | `src/odt.mjs`, `src/odt-pages.mjs`, `src/odt-page-runs.mjs`, `src/odt-styles.mjs`, native designs and change modules |
| Canvases | `src/design-model.mjs`, `src/design-editor.mjs`, `src/design-groups.mjs`, affine/outlines/layout helpers |
| Sharing/redaction | `src/redacted-pdf.mjs`, `src/redaction-*`, `src/editable-redaction-*` |
| Saving/recovery/backups | `src/device-storage.mjs`, `src/recovery.mjs`, `src/save-drain.mjs`, `src/tool-storage.mjs`, `src/workspace-backup.mjs`, `src/encrypted-backup.mjs` |
| PDF / OCR | `src/pdf-workspace.mjs`, `src/pdf-*.mjs`, `src/ocr-*.mjs` |
| App updates/offline | `src/app-updates.mjs`, `src/offline-*.mjs`, `scripts/pwa.mjs` |
| Tests/evidence generators | `test/*.test.mjs`, `e2e/*.spec.mjs`, `scripts/*office*`, `scripts/prepare-*-probe.mjs`, `test/fixtures/office-probes/manifest.json` |
| CI/release | `.github/workflows/ci.yml`, `office-probes.yml`, `pages.yml`, `scripts/ci_plan.py`, `scripts/promote-pages.py`, `scripts/verify-live.py` |

**`dist/index.html` is canonical tracked source. Never delete the entire `dist/` directory.** Builds regenerate bundles/vendor assets but do not recreate every tracked source. Let CI perform routine builds. `package-lock.json` and pinned workflow action/container versions are authoritative; do not refresh them merely for environment setup.

## Storage and recovery

Keep existing browser origin, IndexedDB names/versions and backup/session formats unless an explicit compatible migration is required. Examples: `document-studio-device` v1, `document-studio-recovery` v1, `slate-forge-tools` v1, session key `document-studio.session.v1`. Check actual code before touching them. Workspace tokens are local namespaces, not authentication.

Snapshot before queued writes; reject stale revisions; bind asynchronous work to its original workspace/tool lifetime. Ordinary saves remain independent of optional encrypted recovery. Preserve last good data on failures and export paths. Commit related restored records atomically where supported; validate archive/type/size/model before writes. End session must block late writers from recreating removed ordinary data while preserving unrelated workspaces and deliberately retained encrypted recovery. Use isolated fixtures/fake IndexedDB in authored tests, never real-user storage clearing.

Preserve originals, history, complete backups, body font choices and mobile safe areas. Retained review may include deleted content, prior formatting, source images and hidden layers; preserve disclosures. Redaction outputs are fresh copies and do not erase originals or backups. Browser documents do not transfer between computers/origins with the repository: use the app's explicit backup/export/restore if the user wants document transfer. Never put documents, recovery codes, signing keys or credentials into Git.

Private Site identity `.openai/hosting.json`: `appgprj_6ae296f07e4881918b653497e03232d7`, static directory `dist`. Keep its existing audience/origin; do not recreate, deploy to it or change sharing as a workaround. This web repository is separate from Slate Android.

The marketing site belongs to `iiankehn/slate-forge-site`. Preserve legacy Blob scans alongside portable scan bytes, with existing backup shape. Settings keys and UI ownership are in [Settings](SETTINGS.md).

## Verify and publish

Review the diff and whitespace. Inspect GitHub run summaries and relevant failure reports. Diagnose before retrying and preserve earlier failed native representations. Keep independent inputs separate from application outputs and respect the Office fixture manifest and tolerances.

Merge after exact PR-head checks. Wait for main verification. For authorized runtime publication only, dispatch:

```bash
gh workflow run pages.yml --repo iiankehn/slate-forge-web --ref main -f verification_run_id=SUCCESSFUL_MAIN_RUNTIME_RUN_ID
```

Read the Pages `verify-live` result. Record source, artifact ID, archive hash, checked URLs and worker cache. Runtime and test artifacts retain for 14 days and Pages evidence for 30 days. Keep durable results in dated release records. For docs, verify `plan` and `verify`, explicit runtime skips and zero artifacts.

The [pre-consolidation handoff](https://github.com/iiankehn/slate-forge-web/blob/24da613398bccee2d89e44ea3e58290681a9e65f/docs/DEV_HANDOFF.md) retains earlier setup details, release entries and original headings.
