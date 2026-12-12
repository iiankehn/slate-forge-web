# Word table partial span — [20261212-1213.344](https://github.com/iiankehn/slate-forge-web/releases/tag/20261212-1213.344)

In matching continuous two-column Word sections, a three-cell table grid with automatic widths can now start with a cell spanning the first two columns beside an ordinary third cell. DOCX keeps that row with the following data row. Right-side and later partial spans, final-row merges, and combinations with other merges in the same table retain explicit refusal.

The independent [Writer control](https://github.com/iiankehn/slate-forge-web/actions/runs/48971569638) requires exact native spans, adjacent-cell text, one-page continuous parent restoration, and identical generated/resaved DOCX pixels at 144 DPI. Browser coverage checks the exact grid before and after native download, reopen and saved reload, the one-page measured preview, and preservation of the original. The Node regression checks three successive native exchanges and the original HTML and backup model.

[PR #87](https://github.com/iiankehn/slate-forge-web/pull/87) passed [PR checks](https://github.com/iiankehn/slate-forge-web/actions/runs/48971730946) and [main checks](https://github.com/iiankehn/slate-forge-web/actions/runs/48972866497). Each passed 889 Node tests, 20 tooling checks, 515 browser cases across five profiles and 54 LibreOffice Writer exchanges.

[Pages and live verification](https://github.com/iiankehn/slate-forge-web/actions/runs/48974050488) promoted artifact `16616496036` (50,285,187 bytes) from main run 48972866497, attempt 1, commit `708857dc3380cb37a258ec94f7e19cd026533277`. Archive SHA-256 `21b28edfab945149e94e200ad43bcd32c28c667898820ebdf0fe2f28bf2f8e94`. All 56 live shell and worker URLs matched. Worker cache digest `f3ff4a7ca0da1c8c`.

The accepted PR source was `64dec5e16c77621fe95dd2f95708515535d7dc75`. [Scope](CONTINUOUS_WORD_LAYOUT.md#left-two-cell-span-in-a-three-cell-grid).
