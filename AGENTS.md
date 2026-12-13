# Slate Forge Web development

Read the [development handoff](docs/DEV_HANDOFF.md) for the current release, setup, architecture and evidence. Check current user direction and source before acting on a historical document.

## Work and source

- Work solo unless the user explicitly asks for agents. Keep batches bounded, updates brief and handoffs accurate. Matrix-scoped GA and the approved UI refresh are complete. New feature and compatibility work requires a user request. See [deferred work](docs/PROJECT_STATUS.md).
- Use the canonical `iiankehn/slate-forge-web` repository and synchronized `main`. Preserve dirty files, unpublished commits and historical branches. Do not reset, clean, force-push or silently stash. Preserve the untracked `docs/ROADMAP_SCOPE_AUDIT.md` if present.
- Use Node 24 and `npm ci` with the committed lockfile. `dist/index.html` and `dist/app.css` are tracked source. Preserve `dist/`. GitHub builds regenerate bundles and generated assets.
- Respect environment and browser access policies. Never bypass a URL denial through an alternate host, shell browser automation or raw CDP. Protect credentials, signed artifact URLs and user files.

## Verification and release

- GitHub Actions owns routine tests, builds, browser and Office checks, render comparisons and live release-byte verification. Codex authors tests and probes, reviews source and diagnoses evidence. Local diagnosis requires a specific user request and permitted tooling. Avoid duplicate checks, unchanged retries and background watchers.
- [GitHub verification](docs/GITHUB_VERIFICATION.md) defines automatic docs, isolated UI and full lanes. Docs run the stable `verify` gate with no artifact. The UI lane admits only allowlisted, bounded chrome CSS changes. Shared styles, code, storage, formats, dependencies, tooling, fixtures and ambiguous changes take full verification. Preserve strict assertions and fail on retry-only browser passes.
- Review exact PR-head checks before merging. Verify the actual merge on main. For authorized runtime releases, [promote the exact verified main push artifact](docs/RELEASE_PIPELINE.md) through Pages and verify live bytes and worker cache. Record provenance and limitations in release evidence and use the [UTC build ID](docs/BUILD_IDENTIFIERS.md). A push alone does not deploy.
- Preserve originals, explicit refusals and failed controls. Use the [GA support matrix](docs/GA_SUPPORT_MATRIX.md) and [compatibility inventory](docs/COMPATIBILITY_INVENTORY.md) for scope. Native exchange requires independent controls, actual Writer resaves and strict text, layout, render or review evidence as applicable. Keep claims within the tested environment. Physical devices, Word, assistive technology and printing are outside routine CI certification.

## Product and data

- Keep the editor local-first, account-free and usable offline. Preserve capacity limits, sans-serif interface and new-document defaults, saved fonts, supplied icon/brand assets and mobile safe areas. Essentials is the default. File Settings owns global preferences, shared with the approved mode selector and setup. See [UI ownership](docs/SETTINGS.md).
- Preserve storage names and versions, session/preferences keys, backups and file semantics unless an explicitly requested compatible migration is tested. Keep ordinary saves independent of optional encrypted recovery. Never clear real user storage to diagnose an issue. See [storage and recovery](docs/DEV_HANDOFF.md#storage-and-recovery).
- Preserve the public editor origin `https://slate-web.iiankehn.com/` and the separate private Site identity, audience and origin. Slate Android and the marketing website are separate projects. Keep documents, recovery material and credentials out of Git. Accounts, telemetry, paid services and cloud document storage are outside scope.
