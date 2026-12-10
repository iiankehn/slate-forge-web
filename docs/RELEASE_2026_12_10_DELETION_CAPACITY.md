# Deletion capacity maintenance — 20261210-1038.278

[Release](https://github.com/iiankehn/slate-forge-web/releases/tag/20261210-1038.278) repairs a supported workspace defect: deleting a document when 200 deleted entries already existed produced an invalid 201-entry collection. Device autosave and complete ZIP backup then failed. Delete now refuses before mutation, explains the existing limit and preserves the current document and deleted originals. No automatic purge or limit change was added. See [diagnosis and regression](DELETION_CAPACITY.md).

Accepted PR source `d61cfc86b247c209965d56a93d9c8e9bcee7d475` passed CI 48524974448; runtime `b5361ea6959bceffe925229bd682c1f8515072a0` passed main CI 48527027350. Both passed 846 Node tests, 20 tooling checks, all 405 browser cases without flaky results and 30 actual LibreOffice exchanges. Pages 48528783497 promoted exact artifact 16397660945 (50,282,536 bytes), archive SHA-256 `a1884d619ca9ad5cf13bbb34c11ea0c89ca35441b2e8b5d5cf294a298d77d661`. All 56 live shell/worker URLs and cache `2a6f5412f367b1fb` match.

The new browser journey imports 199 deleted documents, permits the 200th deletion, refuses the next without document/selection/trash changes, then verifies continued writing, explicit device save, reload and a downloaded complete ZIP retaining all deleted originals. It passes in all five existing profiles. No check, retry policy or Office tolerance was relaxed.

Build identity derives from main run 48527027350's UTC creation timestamp and run number 278; the tag points to the runtime above. Pages promoted the exact successful main artifact without rebuilding. Documentation-only closure requires no new runtime deployment.

Scope remains the user-agreed GA support matrix. No format, storage/schema, font, dependency, npm version, origin, private Site, icon or mobile behavior changed. Routine execution ran in GitHub Actions; local work was source review/editing and syntax/whitespace checks. No background watcher remains.

[PR checks](https://github.com/iiankehn/slate-forge-web/actions/runs/48524974448) · [Main checks](https://github.com/iiankehn/slate-forge-web/actions/runs/48527027350) · [Pages/live verification](https://github.com/iiankehn/slate-forge-web/actions/runs/48528783497)
