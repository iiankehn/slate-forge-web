# Deleted-row reading maintenance — 20261210-2248.289

[Release](https://github.com/iiankehn/slate-forge-web/releases/tag/20261210-2248.289) fixes a reachable inconsistency in supported review documents. Pending deleted table rows were already excluded from final/native content and reference indexing, but Find, library body search, word counts and outline still read them. A shared deletion predicate now omits their subtrees while preserving ordinary/inserted rows and original positions. Reader operations never rewrite the document or history. See [diagnosis](DELETED_ROW_READING.md).

Accepted PR source `f469d21834369d1f3003d3a465c05c36a5662a53` passed CI 48664188925; runtime `3008206a1b69745e0ea2892c7514d9a1ba5e3000` passed main CI 48666144426. Both passed 850 Node tests, 20 tooling checks, all 415 browser cases without flaky results and 30 actual LibreOffice exchanges. Pages 48668014465 promoted exact artifact 16464827322 (50,282,600 bytes), archive SHA-256 `c4f0d63928e84636dac0032606b548f257e29726865b552236751981379c44d3`. All 56 live shell/worker URLs and cache `1112911c2263165c` match.

Two Node regressions cover JSON/editor extraction, library queries, exact Find and outline positions, metrics, inserted rows and source preservation. Reject includes the row again; one undo restores its exclusion. The new browser journey imports a real HTML review row, saves/reloads, checks Find/count/outline and original retention, then exercises Reject/undo. All five profiles pass. No assertion, retry policy or Office tolerance was relaxed.

Build identity derives from main run 48666144426's UTC creation timestamp and run number 289; the tag points to the runtime above. Pages promoted the exact successful main artifact without rebuilding. Documentation-only closure requires no new runtime deployment.

Scope remains the agreed GA matrix; capacity expansion stays deferred. No new native row-history support, format, storage/schema, limit, font, dependency, npm version, origin, private Site, icon or mobile layout change. Routine execution ran in Actions; local work was source review/editing and syntax/whitespace checks. No background watcher remains.

[PR checks](https://github.com/iiankehn/slate-forge-web/actions/runs/48664188925) · [Main checks](https://github.com/iiankehn/slate-forge-web/actions/runs/48666144426) · [Pages/live verification](https://github.com/iiankehn/slate-forge-web/actions/runs/48668014465)
