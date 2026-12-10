# Numbering comparison maintenance — 20261210-2038.285

[Release](https://github.com/iiankehn/slate-forge-web/releases/tag/20261210-2038.285) fixes a reachable omission in Compare documents: duplicate a document and change its Page-number style, and the report previously showed zero page-design differences. Compare now includes the existing normalized setting and reports “Page-number style changed.” Documents and numbering/export behavior are unchanged. See [diagnosis](COMPARISON_PAGE_NUMBERS.md).

Accepted PR source `bb8dd15105f9c399abc4439b12c0a0c2159ec81b` passed CI 48639552299; runtime `db68cac02e2fcb2a4aca0600b3cf9612864b1e63` passed main CI 48642245525. Both passed 848 Node tests, 20 tooling checks, all 410 browser cases without flaky results and 30 actual LibreOffice exchanges. Pages 48660451064 promoted exact artifact 16452644237 (50,282,605 bytes), archive SHA-256 `62610dfe5c3a593e2ac0c284346308244dcf82cab0955c6956fe81e82df32bef`. All 56 live shell/worker URLs and cache `c22bd7f0525656a8` match.

The Node regression checks all four nondecimal styles in both directions, unchanged styles, omitted/explicit decimal defaults and invalid-value fallback. The new browser journey uses real duplicate/Page design controls, saves/reloads, requires identical text with one page-design difference, then restores decimal and requires zero differences. All five browser profiles pass. No assertion, retry policy or Office tolerance was relaxed.

Build identity derives from main run 48642245525's UTC creation timestamp and run number 285; the tag points to the runtime above. Pages promoted the exact successful main artifact without rebuilding. Documentation-only closure requires no new runtime deployment.

Scope remains the agreed GA matrix; capacity expansion stays deferred. No format, storage/schema, limit, font, dependency, npm version, origin, private Site, icon or mobile layout change. Routine execution ran in Actions; local work was source review/editing and syntax/whitespace checks. No background watcher remains.

[PR checks](https://github.com/iiankehn/slate-forge-web/actions/runs/48639552299) · [Main checks](https://github.com/iiankehn/slate-forge-web/actions/runs/48642245525) · [Pages/live verification](https://github.com/iiankehn/slate-forge-web/actions/runs/48660451064)
