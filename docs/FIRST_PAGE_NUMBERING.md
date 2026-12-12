# Hide the first page number

In Page Design, turn on **Page numbers** and **Hide the first page number**. The cover has no number. Counting continues, so the second page displays 2. Measured preview and the paged editor follow the same setting.

Use a single section with decimal numbering and no header or footer text for DOCX. The default footer uses a native PAGE field, and the first-page footer is explicitly blank. The importer accepts that current native combination and ignores inactive even-footer references. Active even-page furniture, first-page content, restarts and complex first-page variants retain the existing import fallback.

The optional document layout setting is preserved by editable HTML and workspace backups. ODT export asks for DOCX or editable HTML when first-page suppression is active.

An independent native witness and the application-generated report both retained two portrait pages, printed a blank cover footer followed by 2, and rendered identical generated/resaved 144-DPI pixels. The application control also verified current-file native import for both DOCX files. [Independent Writer control](https://github.com/iiankehn/slate-forge-web/actions/runs/49002432250) · [Application Writer control](https://github.com/iiankehn/slate-forge-web/actions/runs/49002709144)

[Published verification for 20261212-1737.363](RELEASE_2026_12_12_FIRST_PAGE_NUMBERING.md).
