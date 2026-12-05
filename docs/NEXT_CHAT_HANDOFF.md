# Next-session handoff — Slate Forge Web

## Published workspace interface cleanup — December 4, 2026

PR #46 is merged and live from runtime `1a936ca8d139d8005ba4a7af5b43cfeb4e56d005`. Accepted PR source `8925a40d837b146c9d9ae6163bef8e6891d63519` passed CI 47422484438; main CI 47425178446 passed 789 Node regressions, 20 tooling checks, all 295 browser cases without flaky results and 22 actual LibreOffice exchanges. Pages 47427137070 promoted exact artifact 15891105081 (50,272,772 bytes), archive SHA-256 `dc49437e35c141a1773101b287551708cb2dc666919867d979616f7561a715b7`. GitHub verified all 56 live shell/worker URLs and cache `4df4243bcb1c46c9`.

Headers use the existing icon without the wordmark. Plain descriptions replace start-screen slogans, every ribbon action has an icon beside its label, and File has fewer duplicate export/backup controls and manual-save prompts. Browser context menus retain native spelling suggestions. New document exposes saved template creation, reuse and deletion through the existing autosave/backup representation. A retained Firefox safe-area failure showed an 83px opening scroll offset; the repair resets File scroll and focuses without scrolling, with the original assertion unchanged.

The icon redesign remains separate. Browser dictionaries, clipboard permissions, printers and installation depend on the user environment. Existing native-format limits remain in the compatibility inventory. Preserve originals, storage/database/session/backup identifiers, fonts, mobile safe areas and hosting identities. Work solo with GitHub-owned verification, no background watcher and no Windows recovery task. See [release evidence](RELEASE_2026_12_04_WORKSPACE_UI.md) and [interface guide](UI_WORKSPACE_CLEANUP.md).

Development is continuing in the hosted workspace; Windows/DEV repair is deferred. Read the latest AGENTS.md and SECTION_NUMBERING.md status before selecting new roadmap work.

Start with the complete [DEV remote-computer handoff](DEV_HANDOFF.md). It covers the current published runtime, repository state, installation inventory, credentials, architecture, remaining roadmap limits, storage invariants, GitHub-owned verification and release procedure, plus a starter prompt.

Read [AGENTS.md](../AGENTS.md), [GitHub verification](GITHUB_VERIFICATION.md), the newest [roadmap](ROADMAP.md) entries and [compatibility inventory](COMPATIBILITY_INVENTORY.md) before development. Work solo; keep routine builds/tests/browser/Office/live verification in Actions.

The earlier contents of this file described an older release and local verification defaults. They remain in Git history and are superseded by DEV_HANDOFF.md and the November 15 GitHub-owned verification mandate. [CODEX_HANDOFF.md](CODEX_HANDOFF.md) retains the chronological implementation/release record.
