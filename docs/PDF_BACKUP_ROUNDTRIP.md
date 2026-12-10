# Complete PDF backup round-trip limits

## Reachable defect

After an interrupted PDF save, the journal exposes a recovered draft as a separate copy alongside the last committed original. Both are deliberately included by `toolStore.list(workspace, {includeDrafts:true})` in ZIP and encrypted backup exports. For example, a saved 20 MB PDF, its recovered 20 MB draft and another small PDF fit ordinary committed storage but exceed 40 MB in the complete export.

`createWorkspaceBackup` previously checked each PDF and the 120 MB archive envelope, but not the aggregate 40 MB PDF limit. It could generate a backup that `readWorkspaceBackup` refused even in an empty workspace. Encrypted backups wrap the same ZIP and had the same defect. This is a backup-integrity issue, not a request to raise capacity.

## Repair and limits

Complete backup creation now checks aggregate PDF bytes before producing an archive. If saved PDFs plus recovered drafts exceed the existing limit, export explains the problem and directs users to export PDFs separately from PDF & forms. The saved original, recovered draft and other records remain untouched. No copy is silently omitted, merged or purged. The existing text-only emergency backup remains explicitly separate and excludes PDFs/OCR.

Under-limit exports and the exact 40 MB boundary retain both copies and edit models. The new Node regression uses the real tool store and journal, round trips both 20 MB copies, then adds another small saved PDF and verifies refusal plus exact saved/journal preservation. The large fixture exercises backup bytes and models; existing rendered-PDF browser journeys separately cover actual PDF editing and reopening. No limit, format, schema, dependency or UI layout changes.

PR/main and exact-artifact Pages/live verification are pending. The agreed GA support matrix remains the scope; capacity expansion stays deferred.
