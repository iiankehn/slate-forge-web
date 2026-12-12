# Continuous Word table headings — [20261212-1033.335](https://github.com/iiankehn/slate-forge-web/releases/tag/20261212-1033.335)

In compatible continuous two-column Word sections, the first row of a two-cell grid can now span both cells. Vertical merges can follow below. The DOCX copy keeps the heading with the first data row, so a fitting table and its parent return stay on one page. That keep setting can appear on reopen. Later horizontal spans, wider horizontal merges and custom widths remain unsupported.

[PR #84](https://github.com/iiankehn/slate-forge-web/pull/84) passed [PR checks](https://github.com/iiankehn/slate-forge-web/actions/runs/48962550936) and [main checks](https://github.com/iiankehn/slate-forge-web/actions/runs/48963798855). Each passed 889 Node tests, 20 tooling checks, 485 browser cases across five profiles and 48 LibreOffice Writer exchanges. The heading and combined controls preserved native spans, 1/2/1 continuous runs, one page, identical text and exact generated/resaved DOCX pixels at 144 DPI. Browser checks covered measured preview, DOCX download, reopen, saved reload and original preservation.

[Pages and live verification](https://github.com/iiankehn/slate-forge-web/actions/runs/48965003889) promoted artifact `16612401704` (50,284,920 bytes) from run 48963798855, attempt 1, source `c67e16e462b81673c291c5b03ce93c51144fbbd9`. Archive SHA-256 `3fd6b16daaaad4d5bdd0c881d7b5b83ed6be7a892a446da2e8b115f0dac1e9bb`. All 56 live shell and worker URLs matched the artifact. Worker cache digest `79ac81e767d1728c`.

[Retained Writer diagnostics](https://github.com/iiankehn/slate-forge-web/tree/c67e16e462b81673c291c5b03ce93c51144fbbd9/test/fixtures/office-probes/continuous-layout-evidence)

The accepted PR source was `7fdef6aeaea98de9a0302ae036a9f1aadee12151`. Build 335 derives from the main run created at 10:33:38 UTC on December 12, 2026. [Supported scope](CONTINUOUS_WORD_LAYOUT.md#two-cell-heading-follow-up).
