# Page-number style comparison

## Confirmed defect

Compare documents advertises page-design differences. Its explicit layout-key list omitted the existing document-level `pageNumberStyle` setting. Two otherwise identical documents using decimal and Roman/repeated-letter page numbers therefore reported zero page-design differences. This is reachable by duplicating a document, changing Page design → Page-number style and comparing it with the original.

## Repair and verification

Compare now includes the normalized page-number style and reports “Page-number style changed.” Existing layout normalization equates omitted/explicit decimal styles and discards invalid foreign values, so those do not produce false differences. This changes the report only: it does not modify either document, page numbering, native exchange, storage or backup formats.

The Node regression checks all four nondecimal styles in both directions, unchanged styles, equivalent defaults and invalid-value fallback. The browser journey duplicates a document, changes to upper Roman numbering, saves/reloads, compares identical text with one page-design difference, then restores decimal and requires zero differences. GitHub runs it in all five profiles.

PR/main checks and exact-artifact Pages/live verification are pending. Existing support-matrix scope is unchanged; no compatibility or capacity expansion is included.
