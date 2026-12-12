# ODT running header with cover numbering — [20261212-2110.374](https://github.com/iiankehn/slate-forge-web/releases/tag/20261212-2110.374)

ODT reports can carry the same plain running header on the cover and subsequent pages while the cover number is hidden. Both native masters get the same header. Reopen requires matching text and paragraph styles on the two masters.

The separate Writer controls use a native witness and an application export. They check the header above the body, exact A4 pagination and text, blank and 2 footers, current-file native reopen and identical 144-DPI pixels. Browser and Node checks cover measured preview, download, reopen, saved reload, repeated exchanges, editable HTML, backups and original document preservation.

[PR #95](https://github.com/iiankehn/slate-forge-web/pull/95) passed [PR checks](https://github.com/iiankehn/slate-forge-web/actions/runs/49025213367) and [main checks](https://github.com/iiankehn/slate-forge-web/actions/runs/49026659935). Each passed 899 Node tests, 20 tooling checks, 580 browser cases across five profiles and 69 LibreOffice Writer exchanges.

[Pages and live verification](https://github.com/iiankehn/slate-forge-web/actions/runs/49028263954) promoted artifact `16639196942` (50,287,997 bytes) from main run 49026659935, attempt 1, commit `fb766aeaeb57d854c49a8f41eb624693d22b1339`. Archive SHA-256 `773bcb46b25b837e153fc5588d3844362a12db0927093589afe68f5093631647`. All 56 live shell and worker URLs matched. Worker cache digest `1aa563fa532a1c39`.

The accepted PR source was `1685fba2bb6175dd64736dfc11de2c74117e7839`. [Scope](FIRST_PAGE_NUMBERING.md).
