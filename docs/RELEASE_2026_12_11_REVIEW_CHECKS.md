# Review-aware Document checks — 20261211-0151.292

[Release](https://github.com/iiankehn/slate-forge-web/releases/tag/20261211-0151.292) fixes suggestions about retained deleted rows/inline text. Checks now skip deleted subtrees, use the first non-deleted row for headers and current heading excerpts, and mask inline deletions with position-preserving barriers. Originals/history remain intact. [Diagnosis](REVIEW_AWARE_CHECKS.md).

Accepted PR source `e842b86e9c17b801d9bb91474b52a745e89b51e9` passed CI 48692112667; runtime `ce3e89928aafb8ba8be38e52da63a7c6586124ff` passed main CI 48693495883. Both passed 852 Node tests, 20 tooling checks, all 420 browser cases without flaky results and 30 actual LibreOffice exchanges. Pages 48695007702 promoted exact artifact 16478306869 (50,282,623 bytes), archive SHA-256 `b7ade79b90c8a16c909f1221bcbee4c1e710adc0d692cc7e8a28b22817c8c925`. All 56 live shell/worker URLs and cache `f7f38a267850c30c` match.

Two Node regressions cover deleted/live/inserted text, exact Unicode/split-mark ranges, barriers, headers, images/headings and Reject/undo. The five-profile browser journey saves/reloads a review document, rejects/undoes a row deletion, then restores an inline deletion and navigates to its current placeholder. No checks were weakened.

Build identity comes from main run 48693495883's UTC creation timestamp and run number 292; its exact artifact was promoted without rebuilding. Routine suites/build/browser/Office/live verification ran in Actions. Documentation-only closure needs no new deployment. No format/schema, capacity, dependency, font, icon, mobile or native-interoperability expansion. Scope stays the agreed matrix; no watcher remains.

[PR checks](https://github.com/iiankehn/slate-forge-web/actions/runs/48692112667) · [Main checks](https://github.com/iiankehn/slate-forge-web/actions/runs/48693495883) · [Pages/live](https://github.com/iiankehn/slate-forge-web/actions/runs/48695007702)
