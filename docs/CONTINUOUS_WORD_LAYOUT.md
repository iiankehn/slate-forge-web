# Continuous Word layout batch

The December 12 request groups related remaining section cases into a larger delivery: valid vertical table merges with automatic widths; Keep together/Keep with next on direct paragraphs/headings; direct page-break blocks and paragraph Page break before; and plain inline footnotes outside tables. Matching page design and a single-column parent remain required. Entry and parent restoration stay continuous. Originals retain editor/HTML/backup hierarchy; native Word reopens flat current sections.

Table-grid validation refuses holes, overlapping/out-of-range spans and excessive expansion without changing source nodes. Previous valid unmerged models retain their input safety budget. Custom cell widths, embedded tables/pictures, keep/break settings inside lists/cells, cell notes, inner sections, native review history and existing picture-format/sizing/placement limits remain refused. No workspace capacity, storage/schema/backup, font, origin, icon or mobile change.

The native importer recognizes actual Word footnotes as page notes instead of silently placing them at the document end. Measured preview also keeps a compatible flat native parent return on its current page after a paged multicolumn run; nested scopes and changed page designs keep their existing boundaries. Original app documents remain untouched; ordinary files without notes retain their prior default.

Nine new Node cases cover merged spans, malformed grids, direct keep/break properties, footnote text/order/placement, three sanitized native exchanges, physical preview pages, source preservation and refusal bounds. Three five-profile browser journeys cover combined merged tables/keeps, three-page explicit breaks and page-bottom footnotes through actual native download/reopen, saved reload and unchanged stored originals.

Four new Office controls separately test vertical merges, keeps, direct hard/paragraph breaks and plain footnotes. They require current native spans/properties/note text and placement, 1/2/1 balanced runs with continuous entry/restoration; Writer may canonicalize explicit breaks as additional next-page runs, one page for the fitting cases or three explicit-break pages, unchanged text and strict 144-DPI generated/resaved Word pixel equality. Generated Word is the reference; cross-format pixel equivalence is not claimed. The original release refused horizontal merges after the retained first-row merge moved the parent return to an unwanted second page. Writer resaves direct hard/paragraph breaks as five runs (1/2/2/2/1), preserving the three physical pages; the corrected control requires exact native boundaries, per-page markers and unchanged strict pixel comparison. See [retained diagnostic evidence](../test/fixtures/office-probes/continuous-layout-evidence/README.md). All previous 42 controls remain required; failed representations must be retained without relaxed render policies.

Published as [20261212-0553.331](https://github.com/iiankehn/slate-forge-web/releases/tag/20261212-0553.331). [GitHub verification and live artifact evidence](RELEASE_2026_12_12_CONTINUOUS_WORD_LAYOUT.md).

## Two-cell heading follow-up

In a matching two-column continuous child, a table with automatic widths can start with a single cell spanning both grid columns above at least one data row. Later rows can include vertical merges. The DOCX copy uses equal fixed grid widths and keeps the first row with the following row. That keep setting can appear on native reopen. The original nested model, editable HTML and backups retain the authored attributes. This first release covered only the initial two-cell heading.

[Writer controls and failed representations](../test/fixtures/office-probes/continuous-layout-evidence/README.md#two-cell-heading-follow-up) retain the original one-page requirement. [Published verification](RELEASE_2026_12_12_WORD_TABLE_HEADINGS.md) for build 20261212-1033.335.

## Full-width group headings

[Published verification for 20261212-1109.338](RELEASE_2026_12_12_WORD_GROUP_HEADINGS.md).

A table with automatic widths in a matching continuous two-column Word section can have one full-width group heading spanning two or three grid columns. The heading can appear first or later and must have a following row. DOCX export gives the heading “Keep with next” to preserve the parent return. That property can appear on native reopen. The original nested model retains its authored attributes.

That release covered one full-width heading per table.

Writer controls cover a [later two-cell heading](https://github.com/iiankehn/slate-forge-web/actions/runs/48965333472), a [first three-cell heading](https://github.com/iiankehn/slate-forge-web/actions/runs/48965450997) and a [later three-cell heading](https://github.com/iiankehn/slate-forge-web/actions/runs/48965627260). Each requires a single portrait page, continuous 1/2/1 section restoration, exact native spans, matching text and identical generated/resaved DOCX pixels at 144 DPI. Browser tests cover measured preview, download, reopen, saved reload and preservation of the original. Node checks cover three exchanges and the original HTML and backup structure.

## Multiple group headings in one table

[Published verification for 20261212-1142.341](RELEASE_2026_12_12_MULTIPLE_WORD_GROUP_HEADINGS.md).

Matching continuous two-column Word sections can export multiple full-width group headings within one table with automatic widths. Each heading spans a two- or three-cell grid and is followed by a data row. Data rows can contain vertical merges. DOCX export keeps each heading with its next row.

The independent Writer controls exercise [two-cell grids](https://github.com/iiankehn/slate-forge-web/actions/runs/48968530777) and [three-cell grids](https://github.com/iiankehn/slate-forge-web/actions/runs/48968648548). Both require two group headings, vertical data merges, exact native spans and text, continuous parent restoration on one page, and exact generated/resaved DOCX pixels at 144 DPI. Browser tests exercise measured preview, native download, reopen, saved reload, and original preservation. Node coverage includes three successive DOCX exchanges, original HTML and backup preservation, and rejection of consecutive headings.

Partial spans, consecutive headings without intervening data, merged final rows, simultaneous row and column spans in one cell, and custom widths remain outside the supported representation.

## Left two-cell span in a three-cell grid

[Published verification for 20261212-1213.344](RELEASE_2026_12_12_WORD_PARTIAL_SPAN.md).

In matching continuous two-column Word sections, a three-cell table grid with automatic widths can now start with a cell spanning the first two columns beside an ordinary third cell. DOCX keeps that row with the following data row. That release covered the left-side first-row placement.

The independent [Writer control](https://github.com/iiankehn/slate-forge-web/actions/runs/48971569638) requires exact native spans, adjacent-cell text, one-page continuous parent restoration, and identical generated/resaved DOCX pixels at 144 DPI. Browser coverage checks the exact grid before and after native download, reopen and saved reload, the one-page measured preview, and preservation of the original. The Node regression checks three successive native exchanges and the original HTML and backup model.

## Right-side and later partial spans

[Published verification for 20261212-1246.347](RELEASE_2026_12_12_WORD_PARTIAL_PLACEMENTS.md).

A three-cell table grid with automatic widths in a matching continuous two-column Word section can now use one right-side two-cell span in its first row or one left-side two-cell span in a later row. The adjacent cell remains editable and the merged row stays with its following data row.

Separate Writer controls cover the [right-side first row](https://github.com/iiankehn/slate-forge-web/actions/runs/48974332475) and [left-side later row](https://github.com/iiankehn/slate-forge-web/actions/runs/48974500257). Each requires exact native spans, adjacent-cell text, one-page parent restoration, and identical generated and resaved DOCX pixels at 144 DPI. Node checks cover three native exchanges and HTML and backup preservation. Browser cases cover measured preview, download, reopen, saved reload, and original preservation.

Final-row spans, combinations with other merges in the same table, and custom cell widths retain explicit refusal.

## Right-side partial span in a later row

An automatic three-cell grid in matching continuous two-column Word sections supports one two-cell span on either side of any non-final row. The adjacent cell remains editable, and the merged row stays with the following data row.

The Writer control checks a right-side span between ordinary data rows, including the adjacent cell's text, the exact span grid, one-page parent restoration and identical 144-DPI generated/resaved pixels. Browser verification checks the measured preview, native download, reopen, and saved reload. Node verification checks three native exchanges and preservation of the editor model, HTML and backup. [Independent Writer exchange](https://github.com/iiankehn/slate-forge-web/actions/runs/48997884259)

[Published verification for 20261212-1649.358](RELEASE_2026_12_12_WORD_RIGHT_LATER_SPAN.md).
