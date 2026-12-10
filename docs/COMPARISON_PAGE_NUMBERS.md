# Page-number style comparison

## Confirmed defect

Compare documents advertises page-design differences. Its explicit layout-key list omitted the existing document-level `pageNumberStyle` setting. Two otherwise identical documents using decimal and Roman/repeated-letter page numbers therefore reported zero page-design differences. This is reachable by duplicating a document, changing Page design → Page-number style and comparing it with the original.

## Repair and verification

Compare now includes the normalized page-number style and reports “Page-number style changed.” Existing layout normalization equates omitted/explicit decimal styles and discards invalid foreign values, so those do not produce false differences. This changes the report only: it does not modify either document, page numbering, native exchange, storage or backup formats.

The Node regression checks all four nondecimal styles in both directions, unchanged styles, equivalent defaults and invalid-value fallback. The browser journey duplicates a document, changes to upper Roman numbering, saves/reloads, compares identical text with one page-design difference, then restores decimal and requires zero differences. GitHub runs it in all five profiles.

Accepted PR source `bb8dd15105f9c399abc4439b12c0a0c2159ec81b` passed CI 48639552299; merged runtime `db68cac02e2fcb2a4aca0600b3cf9612864b1e63` passed main CI 48642245525. Both passed 848 Node tests, 20 tooling checks, all 410 browser cases with zero flaky results and 30 actual LibreOffice exchanges. Pages/live publication remains blocked by expired CLI authorization (HTTP 401); no dispatch or release has been created. Candidate build `20261210-2038.285`, artifact `16452644237` (50,282,605 bytes), archive SHA-256 `62610dfe5c3a593e2ac0c284346308244dcf82cab0955c6956fe81e82df32bef`. Resume with `gh workflow run pages.yml --repo iiankehn/slate-forge-web --ref main -f verification_run_id=48642245525` after authorization is refreshed, then read live proof and create the release against the accepted runtime. Existing support-matrix scope is unchanged; no compatibility or capacity expansion is included.
