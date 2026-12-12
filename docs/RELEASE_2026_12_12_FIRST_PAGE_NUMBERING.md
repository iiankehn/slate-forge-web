# First-page numbering — [20261212-1737.363](https://github.com/iiankehn/slate-forge-web/releases/tag/20261212-1737.363)

Page Design now offers **Hide the first page number**. A single-section DOCX report with decimal numbering and a plain number-only footer can hide its cover number and display 2 on the next page.

The native representation uses an explicit blank first-page footer and the existing default PAGE field. Active even-page furniture and complex first-page furniture retain their import fallback. Editable HTML and backups preserve the setting.

Independent and application Writer controls checked two-page text and geometry, blank and 2 printed footers, and identical 144-DPI pixels. The application control checked native import on generated and resaved files. Automated browser coverage uses the Page Design control and verifies measured preview, download, reopen, saved reload, and original preservation. [Independent Writer control](https://github.com/iiankehn/slate-forge-web/actions/runs/49002432250) · [Application Writer control](https://github.com/iiankehn/slate-forge-web/actions/runs/49002709144)

[PR #92](https://github.com/iiankehn/slate-forge-web/pull/92) passed [PR checks](https://github.com/iiankehn/slate-forge-web/actions/runs/49003357351) and [main checks](https://github.com/iiankehn/slate-forge-web/actions/runs/49004891078). Each passed 893 Node tests, 20 tooling checks, 565 browser cases across five profiles and 64 LibreOffice Writer exchanges.

[Pages and live verification](https://github.com/iiankehn/slate-forge-web/actions/runs/49006474055) promoted artifact `16630325032` (50,286,839 bytes) from main run 49004891078, attempt 1, commit `1c53491c33cb37251d03014dc815afef33ee04de`. Archive SHA-256 `3f445dee1f5296714f509128d567f47bedd334bf927cbdf4f1838f034acaef42`. All 56 live shell and worker URLs matched. Worker cache digest `8d1fe691e6f90b6a`.

The accepted PR source was `a2cead6bb731a2b874d0eb7ca6bf03129e3083e5`. [Scope](FIRST_PAGE_NUMBERING.md).
