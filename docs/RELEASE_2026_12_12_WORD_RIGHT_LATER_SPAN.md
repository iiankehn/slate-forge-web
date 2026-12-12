# Word later right-side partial span — [20261212-1649.358](https://github.com/iiankehn/slate-forge-web/releases/tag/20261212-1649.358)

A three-cell table grid with automatic widths in matching continuous two-column Word sections now supports one right-side two-cell span in a later non-final row. The merged row stays with its following data row, and the adjacent cell remains editable.

The independent Writer control checks the exact native grid, adjacent-cell text, one-page parent restoration, and identical 144-DPI generated/resaved pixels. Browser checks cover measured preview, native download, reopen, saved reload, and original preservation. Node checks cover three native exchanges, HTML, backup, and existing limits on final-row and combined merges. [Writer control](https://github.com/iiankehn/slate-forge-web/actions/runs/48997884259)

[PR #91](https://github.com/iiankehn/slate-forge-web/pull/91) passed [PR checks](https://github.com/iiankehn/slate-forge-web/actions/runs/48998496468) and [main checks](https://github.com/iiankehn/slate-forge-web/actions/runs/48999949767). Each passed 891 Node tests, 20 tooling checks, 560 browser cases across five profiles and 63 LibreOffice Writer exchanges.

[Pages and live verification](https://github.com/iiankehn/slate-forge-web/actions/runs/49001542116) promoted artifact `16627252943` (50,286,188 bytes) from main run 48999949767, attempt 1, commit `e234e5ee3a5c3b8683e95755fb0e0d5c5381fa30`. Archive SHA-256 `b1fbeeadbdabae6396988d6b12e48b063619c3d727309aebb0e1fea9dc508240`. All 56 live shell and worker URLs matched. Worker cache digest `e2ef989e05d990da`.

The accepted PR source was `6abeb836fb7185621358618f3748f9d592274c7e`. [Scope](CONTINUOUS_WORD_LAYOUT.md#right-side-partial-span-in-a-later-row).
