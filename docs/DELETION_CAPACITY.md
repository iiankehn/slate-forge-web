# Recently deleted capacity

## Defect and repair

The supported workspace stores up to 200 active and 200 deleted documents. The Delete confirmation previously appended to Recently deleted without checking its capacity. With 200 deleted documents already present, deleting another document created an invalid live workspace. Device autosave and complete ZIP backup then rejected it through `validateWorkspaceCounts`; the deletion had already removed the active document.

Delete now checks `MAX_TRASH` before changing any document, active selection or deleted collection. At capacity it leaves the confirmation open and explains that a deleted document must be restored or another workspace used first. Nothing is silently purged. The existing limit, document history, originals and storage/backup formats are unchanged.

## Regression and verification

The browser journey imports 199 deleted documents through the supported legacy backup path. It permits the 200th deletion, refuses the next with unchanged documents/selection/trash, then verifies subsequent writing, device saving, reload and a downloaded complete ZIP containing all 200 deleted originals. It runs in all five existing browser profiles through GitHub Actions.

Published as [20261210-1038.278](https://github.com/iiankehn/slate-forge-web/releases/tag/20261210-1038.278). Accepted PR source `d61cfc86b247c209965d56a93d9c8e9bcee7d475` passed CI 48524974448; runtime `b5361ea6959bceffe925229bd682c1f8515072a0` passed main CI 48527027350. Both passed 846 Node tests, 20 tooling checks, all 405 browser cases without flaky results and 30 actual LibreOffice exchanges. Pages 48528783497 promoted exact artifact 16397660945 (50,282,536 bytes), archive SHA-256 `a1884d619ca9ad5cf13bbb34c11ea0c89ca35441b2e8b5d5cf294a298d77d661`. All 56 live shell/worker URLs and cache `2a6f5412f367b1fb` match. This repairs the agreed saving/workspace baseline; it does not extend the support matrix.
