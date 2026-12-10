# Recently deleted capacity

## Defect and repair

The supported workspace stores up to 200 active and 200 deleted documents. The Delete confirmation previously appended to Recently deleted without checking its capacity. With 200 deleted documents already present, deleting another document created an invalid live workspace. Device autosave and complete ZIP backup then rejected it through `validateWorkspaceCounts`; the deletion had already removed the active document.

Delete now checks `MAX_TRASH` before changing any document, active selection or deleted collection. At capacity it leaves the confirmation open and explains that a deleted document must be restored or another workspace used first. Nothing is silently purged. The existing limit, document history, originals and storage/backup formats are unchanged.

## Regression and verification

The browser journey imports 199 deleted documents through the supported legacy backup path. It permits the 200th deletion, refuses the next with unchanged documents/selection/trash, then verifies subsequent writing, device saving, reload and a downloaded complete ZIP containing all 200 deleted originals. It runs in all five existing browser profiles through GitHub Actions.

Publication is pending PR/main gates and exact-artifact Pages/live verification. This repairs the agreed saving/workspace baseline; it does not extend the support matrix.
