# Running header with cover numbering — [20261212-1818.366](https://github.com/iiankehn/slate-forge-web/releases/tag/20261212-1818.366)

A single-section DOCX report with decimal numbering can use the same plain running header on both pages while hiding the cover page number. The second page still displays 2.

DOCX uses matching first and default header parts, an empty first footer and the existing default PAGE field. Native reopen recovers one shared header and first-page number suppression. Different first-page header text retains the existing fallback.

Independent and application Writer controls check header text, body text, blank and 2 footers, page geometry, current-file import and identical generated/resaved 144-DPI pixels. Node and browser checks cover native exchanges, measured preview, download, reopen, saved reload and preservation of originals, HTML and backups. [Independent control](https://github.com/iiankehn/slate-forge-web/actions/runs/49006956596) · [Application control](https://github.com/iiankehn/slate-forge-web/actions/runs/49006883104)

[PR #93](https://github.com/iiankehn/slate-forge-web/pull/93) passed [PR checks](https://github.com/iiankehn/slate-forge-web/actions/runs/49007056616) and [main checks](https://github.com/iiankehn/slate-forge-web/actions/runs/49009097879). Each passed 895 Node tests, 20 tooling checks, 570 browser cases across five profiles and 65 LibreOffice Writer exchanges.

[Pages and live verification](https://github.com/iiankehn/slate-forge-web/actions/runs/49010729473) promoted artifact `16631566668` (50,286,977 bytes) from main run 49009097879, attempt 1, commit `54c256f89819cf957bd73cdaf1722c53c7e52784`. Archive SHA-256 `5d98b24e9a1fb61ec1be9027fad76eb973bb4f17a6244474c23ee75b270ae580`. All 56 live shell and worker URLs matched. Worker cache digest `a94685c9a861afbc`.

The accepted PR source was `d8da2976fcdbc970e31e27e4974bef2d79286a86`. [Scope](FIRST_PAGE_NUMBERING.md).
