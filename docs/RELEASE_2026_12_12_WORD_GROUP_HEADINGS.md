# Word table group headings — [20261212-1109.338](https://github.com/iiankehn/slate-forge-web/releases/tag/20261212-1109.338)

A table with automatic widths in a matching continuous two-column Word section can have one full-width group heading spanning two or three grid columns. The heading can appear first or later and must have a following row. DOCX export gives the heading “Keep with next” to preserve the parent return. That property can appear on native reopen. The original nested model retains its authored attributes.

Partial spans, multiple horizontal merges in one table, merged final rows, spans across more than three columns, simultaneous horizontal and vertical spans on the same cell, and custom cell widths remain refused.

Writer controls cover a [later two-cell heading](https://github.com/iiankehn/slate-forge-web/actions/runs/48965333472), a [first three-cell heading](https://github.com/iiankehn/slate-forge-web/actions/runs/48965450997) and a [later three-cell heading](https://github.com/iiankehn/slate-forge-web/actions/runs/48965627260). Each requires a single portrait page, continuous 1/2/1 section restoration, exact native spans, matching text and identical generated/resaved DOCX pixels at 144 DPI. Browser tests cover measured preview, download, reopen, saved reload and preservation of the original. Node checks cover three exchanges and the original HTML and backup structure.

[PR #85](https://github.com/iiankehn/slate-forge-web/pull/85) passed [PR checks](https://github.com/iiankehn/slate-forge-web/actions/runs/48965765510) and [main checks](https://github.com/iiankehn/slate-forge-web/actions/runs/48967010001). Each passed 889 Node tests, 20 tooling checks, 500 browser cases across five profiles and 51 LibreOffice Writer exchanges.

[Pages and live verification](https://github.com/iiankehn/slate-forge-web/actions/runs/48968246573) promoted artifact `16612869508` (50,284,999 bytes) from main run 48967010001, attempt 1, commit `d3db458be860f8393a669d24161cdb1224fbb226`. Archive SHA-256 `8a9128e48cb7067b1fcc889318c98b826c60094a9798f31da906261b07e28308`. All 56 live shell and worker URLs matched. Worker cache digest `eeaeb667c023b16b`.

The accepted PR source was `94d4132921a37cb23f3f0b1b4e5ccc24737e4556`. Build 338 derives from the main run created at 11:09:16 UTC on December 12, 2026. [Scope](CONTINUOUS_WORD_LAYOUT.md#full-width-group-headings).
