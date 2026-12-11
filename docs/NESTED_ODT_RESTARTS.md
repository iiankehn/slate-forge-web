# Nested ODT page-number restarts

This continues the documented numbering backlog after nested Word restart delivery. Direct nested new-page ODT sections can restart the global counter at 1–9999. Native import consumes the event once, and parent return continues the child counter while restoring parent furniture and label style. Hidden pages still count. Original editor/HTML/backup models remain unchanged.

At a shared leading boundary, ODT stores the event on the first native paragraph/table, rather than on a section. The innermost exported event wins; reopening canonicalizes that shared event onto the outer section without repeating it on the child. Physical counting and the section hierarchy remain intact; exact restart-attribute ownership at coincident boundaries is not claimed. Explicit continuous starts, embedded sections and list/table-interior assignments retain warned fallback or export refusal. Native review history and other layout/flow limits remain.

Four new Node cases cover three sanitized native exchanges, hidden styled children, one-time events, leading-boundary canonicalization, independent raw nested-heading import, original preservation and refusal bounds. The five-profile browser journey requires saved hierarchy, parent start 49, hidden child restart 7, parent return 8, physical pages 1–3, actual ODT download/reopen, saved reload and unchanged stored originals.

The new Office control independently wraps the existing raw page-run seed in parent/child XML sections and sets the child’s hidden restart to 7. It requires original/normalized/resaved ODT to keep three portrait/landscape/portrait pages, nested section orientations and starts, extracted 1/hidden/8 footer values, current native import and strict 144-DPI pixel equality. Both input XML parts validate against ODF 1.3. All previous 38 cases and render policies remain required.

Implementation is pending PR/main checks and exact-artifact Pages/live verification. No storage/schema/backup, capacity, font, origin, icon or mobile change. Capacity expansion remains deferred.

Verification infrastructure: the first PR attempt spent nearly 17 minutes downloading runner packages and reached the former 20-minute job timeout before completing Office probes. The Office job now has a 30-minute total budget; the 90-second per-command limits and all render/schema/native assertions are unchanged. Failed/cancelled attempts remain evidence.
