# US Legal paper support

## Established gap

Published runtime `1cdf61f1e08255206faecb84e4a1ad71fd8c5294` recognizes only A4 and Letter in document/section normalization and native import. A US Legal page (8.5 × 14 inches, 215.9 × 355.6 mm) therefore falls back to A4 or loses supported native section projection. Preview/export/media code independently embeds the same two-size assumptions. This is a concrete case in the existing paper-geometry inventory, not an additional UI-polish task.

## Bounded change

Add Legal as a third named size using the existing `size` field. Shared portrait dimensions now serve editing, measured pages, images/canvases, ODT masters and Word export. Native point/twip recognition keeps the existing import tolerances; Word Legal dimensions are 12240 × 20160 twips before orientation. Page design and section controls expose the new named value. HTML and editor printing use the normalized Legal print keyword. Legacy A4/Letter dimensions and the A4 default stay unchanged.

Storage/database/session identifiers, backup envelopes and font defaults are unchanged. Older builds that predate Legal support still normalize the newly supported size to their previous default; preserve originals and use the updated app. Arbitrary/custom paper, asymmetric margins, nested Word geometry and complex furniture retain their current limits.

## Acceptance work

Six new Node cases check shared dimensions and native-unit recognition; unknown paper/defaults; measured pages, placed images and print CSS; independent raw ODT masters; repeated native ODT/Word document/section cycles; sanitized HTML, sharing, backups and originals; nested ODT scope restoration with nested Word refusal; and inline/anchored media beyond Letter's landscape width. The earlier Legal rejection assertion now uses still-unsupported Tabloid; its rejection semantics remain enforced.

A five-profile browser workflow checks native download/reopen, saved document/section controls, print CSS and measured Legal landscape pages (1344 × 816 CSS pixels). Two independent Office controls directly change the committed raw seed's middle master to Legal landscape/25.4 mm. ODT raw/normalized/resaved PDFs must remain pixel-identical and schema-valid; generated Word/resaved PDFs must remain pixel-identical, with native Legal size and margins retained. All prior controls and negative cases remain required; no comparison tolerance is relaxed.

GitHub PR/main verification and exact-artifact Pages publication are pending. No local suite/build/browser/Office probe ran.
