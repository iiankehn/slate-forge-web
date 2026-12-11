# Review-aware table of contents — 20261211-0219.295

[Release](https://github.com/iiankehn/slate-forge-web/releases/tag/20261211-0219.295) fixes live contents captions that included deleted heading wording. Reference titles now use the existing current-body extractor before the existing title limit/fallback. Original heading text, marks and review history remain intact. [Diagnosis](REVIEW_AWARE_CONTENTS.md).

Accepted PR source `128fb67390b122a1804d734699e3e8ed15902bd9` passed CI 48695851848; runtime `231678b55cf0ae83a11331470b731c981ab434ba` passed main CI 48697164952. Both passed 853 Node tests, 20 tooling checks, all 425 browser cases without flaky results and 30 actual LibreOffice exchanges. Pages 48698553079 promoted exact artifact 16479813877 (50,282,632 bytes), archive SHA-256 `1074e717597bb6a86798b2dde768fffdf142227458e7528fca77becc6df06a3b`. All 56 live shell/worker URLs and cache `6f27284135c54b19` match.

The Node regression covers paired Unicode revisions, empty-current-title fallback, live cache refresh, Reject and undo. The five-profile browser journey saves/reloads, navigates from contents to the original heading position, rejects/undoes the replacement and checks an actual downloaded HTML copy with original wording retained in the source. No checks were weakened.

Build identity derives from main run 48697164952's UTC creation timestamp and run number 295. Pages promoted its exact artifact without rebuilding. Routine suites/build/browser/Office/live verification ran in Actions. Documentation-only closure needs no new deployment. Formats, identifiers, limits, fonts, origins, icons and mobile layout remain unchanged; scope stays the agreed matrix. No watcher remains.

[PR checks](https://github.com/iiankehn/slate-forge-web/actions/runs/48695851848) · [Main checks](https://github.com/iiankehn/slate-forge-web/actions/runs/48697164952) · [Pages/live](https://github.com/iiankehn/slate-forge-web/actions/runs/48698553079)
