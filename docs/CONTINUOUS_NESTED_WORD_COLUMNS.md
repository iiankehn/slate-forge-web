# Continuous nested Word columns

This extends the documented section/layout backlog after nested new-page export. A continuous child can now change balanced column count inside a single-column parent without forcing a page break on entry or parent restoration. Paper, uniform margin, orientation, furniture and numbering must match the effective parent. Original nesting stays in the editor, HTML and backups; native Word reopening produces flat current sections.

The bounded continuous child supports text, headings, line breaks and lists. Geometry/furniture changes, multicolumn parents, objects/notes/canvases, deeper scopes inside the continuous child and explicit paragraph pagination remain refused. Existing nested numbering/clearing/review and sequential-Word refusals remain intact. New-page nested scopes keep their prior behavior.

Regressions cover 2/3-column plans, continuous restoration, exact native break types, sanitized repeated DOCX exchanges, source preservation and refusal bounds. The browser journey verifies saved nesting, a single measured page before and after actual Word download/reopen, native 1/2/1 columns with continuous breaks, and original preservation.

The new Office case authors and retains a compatible continuous nested model from the existing raw text seed, deliberately clearing source pagination to define this new control. It requires one portrait page, three native 1/2/1 balanced runs, no native page-break boundaries after actual Writer resave, unchanged text and strict 144-DPI source/resaved Word pixel equality. Its reference is generated Word; no cross-format ODT/Word pixel equivalence is claimed. All previous 31 cases remain required.

Implementation is pending PR/main gates and exact-artifact Pages/live verification. No source originals, storage/backup identifiers, schema, fonts, origins, icons or mobile behavior change. Capacity expansion remains deferred; broader compatibility development remains active.
