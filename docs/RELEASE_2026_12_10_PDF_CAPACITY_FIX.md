# PDF capacity maintenance — 20261210-0427.275

[Release](https://github.com/iiankehn/slate-forge-web/releases/tag/20261210-0427.275) fixes a reachable race in complete-backup/recovery restoration: preflight capacity checks could both observe room before separate storage transactions committed. The storage layer now checks aggregate PDF bytes in the same read/write transaction as each save/restore, excluding the prior bytes of replacement saves. Over-capacity writes abort and preserve existing records. Existing caller checks remain early feedback. See [source diagnosis](PDF_CAPACITY_ATOMICITY.md).

Accepted source `9b6b8b09b99c2cd6340dc79110b49ca6113c46dc` passed PR CI 48470751900; runtime `e4456a9e1645ebfa89355010dac5189e682f5935` passed main CI 48472136346. Both passed 846 Node regressions, 20 tooling checks, all 400 browser cases without flaky results and 30 actual LibreOffice exchanges. Pages 48473480506 promoted exact artifact 16364819326 (50,282,485 bytes), SHA-256 `effc4919a206aad2c05bcf91e59d80db94449e47b67236ba670fddbf8ef71884`; all 56 live shell/worker URLs and cache `0caf6d205c711df2` match.

The added Node regression concurrently attempts two 25 MB restores and requires exactly one success. It checks rejected batches and individual inserts preserve the survivor, a 39 MB replacement succeeds without double-counting, a further 2 MB insert fails and other workspaces remain independent. Existing browser PDF/backup workflows and all native Office checks remain required and passed. No assertion, capacity limit or render tolerance was relaxed.

Build identity comes from main run 48472136346's UTC creation timestamp and run number 275. The tag points to the accepted runtime above. Pages promoted the exact main artifact without rebuilding or repeating browsers. No semantic release number or npm version increment was introduced. Documentation-only closure reuses runtime proof and requires no Pages republish.

This is maintenance within the user-agreed matrix only. No format, schema, dependency, font, origin, private Site, icon or mobile behavior changed. Routine suites/builds/browser/Office/live checks ran in GitHub Actions; local work was source review, editing and syntax/whitespace checks. No background watcher remains.

[PR checks](https://github.com/iiankehn/slate-forge-web/actions/runs/48470751900) · [Main checks](https://github.com/iiankehn/slate-forge-web/actions/runs/48472136346) · [Pages/live verification](https://github.com/iiankehn/slate-forge-web/actions/runs/48473480506)
