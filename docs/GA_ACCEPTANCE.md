# GA 1.0.0 candidate acceptance — December 10, 2026

**Status: candidate technically verified and published; final GA scope clarification pending.** Version 1.0.0 already exists in the committed package/lockfile; this candidate aligns public release messaging and actual support claims without changing document/storage formats or removing features.

## Scope and triage

The [supported-workflow matrix](GA_SUPPORT_MATRIX.md) is the bounded release baseline. The [finite readiness register](GA_READINESS.md) identifies GA-01 claims alignment and GA-02 candidate identity, combined in this candidate. GA-03 technical gates passed. The final declaration remains pending clarification of whether any remaining documented unsupported case is mandatory for GA.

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

Declare GA only after the table and exact source/artifact evidence are completed. Record actual failures and repairs, if any. No unresolved data-loss, silent-corruption or supported everyday-workflow blocker may be hidden by the release label. New reproducible defects after acceptance become tracked maintenance work; do not claim all possible bugs have been eliminated.

Preserve originals, storage/database/session/backup identifiers, fonts, origins, private Site and mobile fixes. No icon redesign, Windows recovery task, account/cloud service or background watcher is introduced. January 1, 2027 remains the hard deadline; the target is earlier when evidence is complete, not an obligation to wait until December 28.

## Verified candidate evidence

Accepted PR source `150315474d358af552c8c7adcc38b69598b6cc33` passed CI 48440030108; candidate runtime `2726fd5abc4e084a0d7d99f4ad40fb9818a82071` passed main CI 48441646864. Both passed 845 Node regressions, 20 tooling checks, all 395 browser cases without flaky results and 30 actual LibreOffice exchanges. Pages 48443338631 promoted exact artifact 16351367822 (50,282,334 bytes), archive SHA-256 `1ce5714a43a76723900e43e380e039fd5992d2536e059f1e2f0116cdb2385fdf`. GitHub verified all 56 live shell/worker URLs and cache `abc5347afc59b694`.

The guidance-only run 48439819223 was superseded before acceptance to combine final messaging into this candidate; its artifacts were not promoted. Accepted PR/main runs passed without flaky results or weakened assertions. No v1.0.0 final release tag/declaration was made while the scope clarification is pending. The existing package/lockfile version 1.0.0 alone is not a GA declaration.
