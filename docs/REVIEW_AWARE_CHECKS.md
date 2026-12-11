# Review-aware Document checks

Document checks already ignored deleted block revisions, but still scanned pending deleted table rows and inline text. Retained removed placeholders/images could produce suggestions about discarded material. It also used a deleted first row to decide whether a table had headers, and heading excerpts could include removed inline text.

The checker now uses the shared deletion predicate. It skips deleted subtrees and uses the first non-deleted row for the header suggestion. Inline deleted spans occupy position-preserving barriers in placeholder scanning, like inline objects, so suggestions neither target removed text nor span over it. Current heading text supplies excerpts. Ordinary and inserted content stays eligible. No reader mutates the document or review history.

Node regressions cover live split-mark/Unicode ranges, removed placeholders/excerpts, deleted-span barriers, inserted content, first-current-row headers, image/heading suggestions, source preservation and Reject/undo. The five-profile browser journey imports an HTML review document, saves/reloads, verifies no suggestions for retained deletions, rejects/undoes the row deletion, then rejects the inline deletion and navigates to its now-current placeholder.

This repairs existing supported reading/review behavior. No new native row-history interoperability, storage/backup format, capacity, dependency, font, origin, icon or mobile layout change. Capacity expansion stays deferred. PR/main and exact-artifact Pages/live verification are pending.
