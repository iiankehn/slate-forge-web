# Word partial span placements — [20261212-1246.347](https://github.com/iiankehn/slate-forge-web/releases/tag/20261212-1246.347)

A three-cell table grid with automatic widths in a matching continuous two-column Word section can now use one right-side two-cell span in its first row or one left-side two-cell span in a later row. The adjacent cell remains editable and the merged row stays with its following data row.

Separate Writer controls cover the [right-side first row](https://github.com/iiankehn/slate-forge-web/actions/runs/48974332475) and [left-side later row](https://github.com/iiankehn/slate-forge-web/actions/runs/48974500257). Each requires exact native spans, adjacent-cell text, one-page parent restoration, and identical generated and resaved DOCX pixels at 144 DPI. Node checks cover three native exchanges and HTML and backup preservation. Browser cases cover measured preview, download, reopen, saved reload, and original preservation.

Right-side spans in later rows, final-row spans, combinations with other merges in the same table, and custom cell widths retain explicit refusal.

[PR #88](https://github.com/iiankehn/slate-forge-web/pull/88) passed [PR checks](https://github.com/iiankehn/slate-forge-web/actions/runs/48974624590) and [main checks](https://github.com/iiankehn/slate-forge-web/actions/runs/48975971764). Each passed 889 Node tests, 20 tooling checks, 525 browser cases across five profiles and 56 LibreOffice Writer exchanges.

[Pages and live verification](https://github.com/iiankehn/slate-forge-web/actions/runs/48977339779) promoted artifact `16617841194` (50,285,283 bytes) from main run 48975971764, attempt 1, commit `7dd6e077ae82f5d9add0860575f040f2e430237b`. Archive SHA-256 `2eeaad63a50bcbc33558a0e34d7360bfd26d247bb4f38a98d0f9971dc9ee238e`. All 56 live shell and worker URLs matched. Worker cache digest `595bd6f17e73cf2b`.

The accepted PR source was `4bb326a60fdf6fd4d54482047679d0272ba6fdbc`. [Scope](CONTINUOUS_WORD_LAYOUT.md#right-side-and-later-partial-spans).
