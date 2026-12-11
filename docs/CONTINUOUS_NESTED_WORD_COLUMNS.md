# Continuous nested Word columns

This extends the documented section/layout backlog after nested new-page export. A continuous child can now change balanced column count inside a single-column parent without forcing a page break on entry or parent restoration. Paper, uniform margin, orientation, furniture and numbering must match the effective parent. Original nesting stays in the editor, HTML and backups; native Word reopening produces flat current sections.

The bounded continuous child supports text, headings, line breaks and lists. Geometry/furniture changes, multicolumn parents, objects/notes/canvases, deeper scopes inside the continuous child and explicit paragraph pagination remain refused. Existing nested numbering/clearing/review and sequential-Word refusals remain intact. New-page nested scopes keep their prior behavior.

Regressions cover 2/3-column plans, continuous restoration, exact native break types, sanitized repeated DOCX exchanges, source preservation and refusal bounds. The browser journey verifies saved nesting, a single measured page before and after actual Word download/reopen, native 1/2/1 columns with continuous breaks, and original preservation.

The new Office case authors and retains a compatible continuous nested model from the existing raw text seed, deliberately clearing source pagination to define this new control. It requires one portrait page, three native 1/2/1 balanced runs, no native page-break boundaries after actual Writer resave, unchanged text and strict 144-DPI source/resaved Word pixel equality. Its reference is generated Word; no cross-format ODT/Word pixel equivalence is claimed. All previous 31 cases remain required.

Published as [20261211-0533.303](https://github.com/iiankehn/slate-forge-web/releases/tag/20261211-0533.303). Accepted PR source `d1fa3b0a6a9e0eeacaef62e79b35ad45de6cf72c` passed CI 48720222592; runtime `44c32f747158358b6566c0a8ea6b476fa72bce8f` passed main CI 48721557437. Both passed 860 Node tests, 20 tooling checks, all 435 browser cases without flaky results and 32 actual LibreOffice exchanges. Pages 48764025008 promoted exact artifact 16490408851 (50,283,795 bytes), SHA-256 `c465b7b8d7ed28d5df2ce9210f4be1b0b5d0c30c0b319a66094ccfecf044b86b`. All 56 live shell/worker URLs and cache `581d521655aab3bd` match. No source originals, storage/backup identifiers, schema, fonts, origins, icons or mobile behavior change. Capacity expansion remains deferred; broader compatibility development remains active.

The later [nested furniture extension](NESTED_WORD_FURNITURE.md) supports clearing header/footer text and overriding field visibility at nested new-page boundaries. Nested restart/style and changed continuous-furniture limits remain.

The later [nested Word style extension](NESTED_WORD_NUMBER_STYLES.md) supports style overrides at nested new-page boundaries with parent restoration. Changed continuous styles and nested restarts retain their limits.

The later [continuous nested table extension](CONTINUOUS_NESTED_WORD_TABLES.md) supports direct plain unmerged tables with automatic cell widths. Other object/pagination and changed-design limits remain.

The later [continuous nested picture extension](CONTINUOUS_NESTED_WORD_PICTURES.md) supports direct full-column inline PNG/JPEG pictures. Custom sizing/alignment/shapes, floating/page-positioned and embedded pictures retain their limits.
