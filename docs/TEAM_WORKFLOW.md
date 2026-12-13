# Slate Forge solo workflow

On November 11, 2026 the user stopped all agents and requested solo work without rushing. This supersedes both earlier specialist arrangements. Do not spawn or resume agents unless the user explicitly asks for them again.

The primary assistant owns development, test/probe authoring, source review and failure diagnosis. GitHub Actions owns test execution, production builds, browser/Office checks and release-byte verification. The user's November 15 instruction supersedes older local-validation routines and skill defaults. Keep routine execution off the Codex machine. Do not duplicate passing CI checks locally, download whole release archives for local verification, or keep a background watcher running after a turn. Read workflow summaries and retrieve the failed profile's evidence when needed. Local diagnosis requires an explicit user request.

Preserve checkpoints and pending work; never reset, force-push, discard user changes or silently stash. Keep the existing origins, private Site, storage/backup identifiers, fonts and mobile fix. Author coherent batches, push the PR and let Actions run. New PR commits cancel stale PR checks automatically. Avoid minute-by-minute status polling; a small number of status reads at useful integration points is enough.

The stable `verify` check enforces the automatically selected docs, isolated UI or full lane. See [GitHub verification](GITHUB_VERIFICATION.md) for required jobs, strict browser outcomes and current evidence. Review the exact PR head before merging and verify merged main independently. For authorized releases, follow [Pages promotion](RELEASE_PIPELINE.md) and read the live byte/cache result.

Read the [development handoff](DEV_HANDOFF.md) for current work and [the archived workflow](https://github.com/iiankehn/slate-forge-web/blob/24da613398bccee2d89e44ea3e58290681a9e65f/docs/TEAM_WORKFLOW.md) for earlier arrangements and release evidence.
