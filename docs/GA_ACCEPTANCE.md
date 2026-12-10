# GA 1.0.0 acceptance — December 10, 2026

**Status: GA 1.0.0 accepted and published on December 10, 2026.** The accepted GA source identifies version 1.0.0 in its package/lockfile; this candidate aligns public release messaging and actual support claims without changing document/storage formats or removing features.

## Scope and triage

On December 10, 2026 the user confirmed: “Let’s stick to the support matrix for now and only that.” The matrix is the agreed GA scope. Work beyond it is excluded unless the user explicitly changes that scope; maintain reproducible defects within the supported workflows.

The [supported-workflow matrix](GA_SUPPORT_MATRIX.md) is the bounded release baseline. The [finite readiness register](GA_READINESS.md) identifies GA-01 claims alignment and GA-02 candidate identity, combined in this candidate. GA-03 is closed: the user confirmed the matrix-only scope, all technical gates passed, and the verified runtime is published and tagged v1.0.0.

Initial triage found obsolete ODT canvas/review help and beta release wording. Those are corrected in the candidate. It established no unresolved critical functional defect in the supported baseline. Known native-format refusals and demonstrated external-editor losses remain explicit in the [compatibility inventory](COMPATIBILITY_INVENTORY.md); they are not labelled implemented or silently removed. No universal Word/ODT, arbitrary PDF/XFA or physical-device certification is claimed.

## Required evidence

| Acceptance area | Existing evidence and required candidate gate | Candidate result |
| --- | --- | --- |
| Everyday writing, document management and templates | Formatting/selection/search/library/template/undo regressions and five-profile browser journeys | Passed accepted PR/main checks. |
| Data safety and recovery | Save/drain/capacity/conflicting writer/storage failure/recovery/backup regressions; actual downloaded PDF/ZIP/encrypted restore and repeated reload/multi-tab browser workflows | Passed accepted PR/main checks. |
| Supported native exchange and originals | Native/retained/sanitized import/export regression corpus, real browser downloads/reopen and 30 actual LibreOffice schema/native geometry/text/render controls | Passed accepted PR/main checks. |
| Offline, automatic updates and capability guidance | Project-relative static/worker checks, multi-tab save-aware A→B update/offline journey and prepared OCR recognition | Passed accepted PR/main checks. |
| Accessibility and mobile | Current automated axe, keyboard/focus, responsive and simulated safe-area/rotation browser coverage | Passed accepted PR/main checks; physical-device/screen-reader/printer certification is not implied. |
| Truthful release and help | Plain release messaging, accurate native/retained/preview guidance and retained source-data disclosure, visible supported-workflow matrix | Accepted and published as the PR #66 candidate. |
| Exact public artifact | Accepted main source/run, immutable artifact ID/digest, Pages promotion and verified live files/worker cache | Passed exact-artifact Pages/live reconciliation; see evidence below. |

All existing assertions, negative cases, five profiles and retry-only rejection rules remain required. No new tests merely mirror this copy change; existing functional evidence covers the modes described. Routine suites/builds/browser/Office/live-byte checks belong to GitHub Actions. Local work is source/evidence review, editing and syntax/whitespace checks.

## Release and maintenance boundary

The table and exact source/artifact evidence are complete. GA is accepted for the stated matrix. No unresolved data-loss, silent-corruption or supported everyday-workflow blocker may be hidden by the release label. New reproducible defects after acceptance become tracked maintenance work; do not claim all possible bugs have been eliminated.

Preserve originals, storage/database/session/backup identifiers, fonts, origins, private Site and mobile fixes. No icon redesign, Windows recovery task, account/cloud service or background watcher is introduced. January 1, 2027 remains the hard deadline; the target is earlier when evidence is complete, not an obligation to wait until December 28.

## Verified runtime evidence

Accepted PR source `150315474d358af552c8c7adcc38b69598b6cc33` passed CI 48440030108; candidate runtime `2726fd5abc4e084a0d7d99f4ad40fb9818a82071` passed main CI 48441646864. Both passed 845 Node regressions, 20 tooling checks, all 395 browser cases without flaky results and 30 actual LibreOffice exchanges. Pages 48443338631 promoted exact artifact 16351367822 (50,282,334 bytes), archive SHA-256 `1ce5714a43a76723900e43e380e039fd5992d2536e059f1e2f0116cdb2385fdf`. GitHub verified all 56 live shell/worker URLs and cache `abc5347afc59b694`.

The guidance-only run 48439819223 was superseded before acceptance to combine final messaging into this candidate; its artifacts were not promoted. Accepted PR/main runs passed without flaky results or weakened assertions. The candidate initially awaited scope clarification. That question is now resolved by the user’s matrix-only instruction, and v1.0.0 is published at the accepted runtime.

## Final candidate and publication evidence

Accepted PR source `150315474d358af552c8c7adcc38b69598b6cc33` passed CI 48440030108; GA runtime `2726fd5abc4e084a0d7d99f4ad40fb9818a82071` passed main CI 48441646864. Both passed 845 Node regressions, 20 tooling checks, all 395 browser cases without flaky results and 30 actual LibreOffice exchanges. Pages 48443338631 promoted exact artifact 16351367822 (50,282,334 bytes), archive SHA-256 `1ce5714a43a76723900e43e380e039fd5992d2536e059f1e2f0116cdb2385fdf`. GitHub verified all 56 live shell/worker URLs and cache `abc5347afc59b694`.

The [v1.0.0 GitHub release](https://github.com/iiankehn/slate-forge-web/releases/tag/v1.0.0) resolves to the accepted runtime above. The guidance-only run 48439819223 was superseded before acceptance to combine final messaging into this candidate; none of its artifacts was promoted. The accepted PR and main gates passed without retry-only cases or weakened assertions. Previous historical failures remain recorded in their own releases.

The final change corrects guidance/release text; existing functional coverage remains required and passed. No new test merely mirrors these copy edits, no format or feature was removed, and no new certification is claimed. Runtime artifact evidence is reused for the documentation-only closure; no rebuild or Pages republish is needed.

## In-scope maintenance — 1.0.1

PR #67 repairs rejected legacy JSON imports that could leak snippets into later saves. This is a supported restore-integrity fix; the GA scope and v1.0.0 acceptance history are unchanged. Accepted PR source `6df1bcc8c8023b291af22b68f58f2308994d3b13` passed CI 48452386755; patch runtime `651519a19c90fbb0c32854d83428c224a4c03e44` passed main CI 48454546106. Both passed 845 Node regressions, 20 tooling checks, all 400 browser cases without flaky results and 30 actual LibreOffice exchanges. Pages 48456043545 promoted exact artifact 16357593036 (50,282,337 bytes), archive SHA-256 `04c89854e04be04d9d1fc2dbf2abadfed479d9fc83bb18a06266e2a8170dedcc`. GitHub verified all 56 live shell/worker URLs and cache `94fa7e2271cf85e3`. See [release record](RELEASE_2026_12_10_LEGACY_BACKUP_FIX.md) and [patch release](https://github.com/iiankehn/slate-forge-web/releases/tag/v1.0.1).

## In-scope maintenance — 20261210-0427.275

PR #68 enforces existing PDF capacity atomically across saves/restores, preserving prior records after rejection. Matrix scope and original GA acceptance history are unchanged. Accepted source `9b6b8b09b99c2cd6340dc79110b49ca6113c46dc` passed PR CI 48470751900; runtime `e4456a9e1645ebfa89355010dac5189e682f5935` passed main CI 48472136346. Both passed 846 Node regressions, 20 tooling checks, all 400 browser cases without flaky results and 30 actual LibreOffice exchanges. Pages 48473480506 promoted exact artifact 16364819326 (50,282,485 bytes), SHA-256 `effc4919a206aad2c05bcf91e59d80db94449e47b67236ba670fddbf8ef71884`; all 56 live shell/worker URLs and cache `0caf6d205c711df2` match. [Release](https://github.com/iiankehn/slate-forge-web/releases/tag/20261210-0427.275).
