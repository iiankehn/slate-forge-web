# Deleted-row reading tools

## Reachable defect

Supported retained review documents can contain a pending table-row deletion (`rowChange.kind: delete`). The row's original remains available for Reject and undo. Reference indexing, final native exports and image layout already skip it, but library body extraction, Find, document statistics and the outline did not. A word present only in that deleted row could therefore appear in search and counts, and a deleted heading appeared in the outline. Existing inline/block deletion exclusions establish the intended reading behavior.

## Repair and verification

A shared deletion predicate handles deleted row attributes alongside existing inline/block deletions for JSON and ProseMirror nodes. Body extraction/library indexing, Find, outline and statistics now skip deleted row subtrees. Inserted and ordinary rows remain included. Original positions remain valid; the document and review history are never rewritten by these readers.

Node regressions cover JSON/editor body text, library search, inserted rows, exact Find positions, word/paragraph/heading counts, outline positions and source immutability. Reject makes the row readable again; one undo restores the pending deletion and its exclusion. The five-profile browser journey imports a supported HTML review row, saves/reloads, verifies Find/count/outline behavior and retained originals, then exercises Reject and undo.

This is supported reading/review maintenance, not new native row-history interoperability. Existing format/refusal boundaries, storage/backup identifiers, fonts, limits, origins, icon and mobile layout stay unchanged. PR/main and exact-artifact Pages/live verification are pending.
