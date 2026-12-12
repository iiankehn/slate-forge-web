# Hide the first page number

In Page Design, turn on **Page numbers** and **Hide the first page number**. The cover has no number. Counting continues, so the second page displays 2. Measured preview and the paged editor follow the same setting.

Use a single section with decimal numbering and a number-only footer for DOCX. The default footer uses a native PAGE field, and the first-page footer is explicitly blank. The importer accepts that current native combination and ignores inactive even-footer references. Active even-page furniture, distinct first-page content, restarts and complex first-page variants retain the existing import fallback.

The optional document layout setting is preserved by editable HTML and workspace backups. ODT export asks for DOCX or editable HTML when first-page suppression is active.

An independent native witness and the application-generated report both retained two portrait pages, printed a blank cover footer followed by 2, and rendered identical generated/resaved 144-DPI pixels. The application control also verified current-file native import for both DOCX files. [Independent Writer control](https://github.com/iiankehn/slate-forge-web/actions/runs/49002432250) · [Application Writer control](https://github.com/iiankehn/slate-forge-web/actions/runs/49002709144)

[Published verification for 20261212-1737.363](RELEASE_2026_12_12_FIRST_PAGE_NUMBERING.md).

## Shared running header

Enter plain header text in Page Design to print it on both the cover and subsequent pages. The DOCX exporter writes matching first and default header parts. Native import requires the same plain text in both parts and retains it as the single running header in the existing layout model.

The independent and application Writer controls cover the same header on both pages, blank and 2 footers, two-page body text and geometry, identical generated/resaved 144-DPI pixels and current-file native reopen. Browser coverage checks measured preview, native download, reopen and saved reload. Node coverage checks three native exchanges, HTML, backups and original preservation, plus the existing fallback for different first-page header text. [Independent Writer control](https://github.com/iiankehn/slate-forge-web/actions/runs/49006956596) · [Application Writer control](https://github.com/iiankehn/slate-forge-web/actions/runs/49006883104)

[Published verification for 20261212-1818.366](RELEASE_2026_12_12_FIRST_PAGE_RUNNING_HEADER.md).
