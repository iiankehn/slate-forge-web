# Atomic PDF workspace capacity

The supported PDF workspace limit is 40,000,000 bytes. Before this repair, complete-backup/recovery imports checked a previously read inventory before `putMany`, while `toolStore.putMany` itself guarded IDs and ended workspaces but not aggregate capacity. Concurrent imports could each pass the earlier check and commit more than the supported limit. Individual saves also lacked a transactional aggregate check.

The storage layer now reads current records and checks the aggregate within the same serialized IndexedDB read/write transaction that commits the save/restore. A replacement excludes the old record before adding its new bytes. Workspace boundaries, revision checks, identifier collisions and ended-workspace protection remain intact. A capacity failure aborts without changing existing records. Existing caller checks remain useful early feedback; no limit is raised and no storage/backup format changes.

A regression concurrently restores two 25 MB batches and requires exactly one to succeed, then checks an oversized batch and individual insert cannot change the survivor. A 39 MB replacement must succeed without double-counting its previous bytes, a further 2 MB insert must fail, and another workspace remains independent. This is a storage-policy test; current browser PDF/backup workflows and actual Office cases remain required.

Verification/publication pending. The user-confirmed matrix remains the only scope. No local test/build/browser/Office suite ran. Release identity follows `YYYYMMDD-HHMM.<build number>` from the accepted main build, without npm version increments.
