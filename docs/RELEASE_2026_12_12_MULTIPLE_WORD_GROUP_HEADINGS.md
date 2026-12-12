# Multiple Word table group headings — [20261212-1142.341](https://github.com/iiankehn/slate-forge-web/releases/tag/20261212-1142.341)

Matching continuous two-column Word sections can export multiple full-width group headings within one table with automatic widths. Each heading spans a two- or three-cell grid and is followed by a data row. Data rows can contain vertical merges. DOCX export keeps each heading with its next row.

The independent Writer controls exercise [two-cell grids](https://github.com/iiankehn/slate-forge-web/actions/runs/48968530777) and [three-cell grids](https://github.com/iiankehn/slate-forge-web/actions/runs/48968648548). Both require two group headings, vertical data merges, exact native spans and text, continuous parent restoration on one page, and exact generated/resaved DOCX pixels at 144 DPI. Browser tests exercise measured preview, native download, reopen, saved reload, and original preservation. Node coverage includes three successive DOCX exchanges, original HTML and backup preservation, and rejection of consecutive headings.

Partial spans, consecutive headings without intervening data, merged final rows, simultaneous row and column spans in one cell, and custom widths remain outside the supported representation.

[PR #86](https://github.com/iiankehn/slate-forge-web/pull/86) passed [PR checks](https://github.com/iiankehn/slate-forge-web/actions/runs/48968764395) and [main checks](https://github.com/iiankehn/slate-forge-web/actions/runs/48970011959). Each passed 889 Node tests, 20 tooling checks, 510 browser cases across five profiles and 53 LibreOffice Writer exchanges.

[Pages and live verification](https://github.com/iiankehn/slate-forge-web/actions/runs/48971312973) promoted artifact `16614962342` (50,285,031 bytes) from main run 48970011959, attempt 1, commit `996470b47ec20634c87f1d9a14c2eeb98222f7b0`. Archive SHA-256 `331788f0c1216639fa5442a4917fc803b3df6e9bf0a932d7efee1c675700d123`. All 56 live shell and worker URLs matched. Worker cache digest `e4901fdad495ef6d`.

The accepted PR source was `d8baa4a5a9a2d4e397fc252b7a80ab434c9e10bd`. [Scope](CONTINUOUS_WORD_LAYOUT.md#multiple-group-headings-in-one-table).
