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

## ODT cover-number diagnostic

An independent ODT witness assigned the first body paragraph to a `Cover` master. Its footer was empty, and its `style:next-style-name` pointed to the `Standard` master, which had one current-page field. Both masters shared the same A4 page layout. Writer preserved the explicit assignment and successor link, two portrait pages of 595.30 × 841.89 points, the cover and report text, blank and 2 footers, and identical 144-DPI pixels. The [GitHub control](https://github.com/iiankehn/slate-forge-web/actions/runs/49011103433) failed native reopen.

The generated file defines Cover before Standard. Writer reverses that order on resave while retaining the paragraph's explicit assignment to Cover. Slate Forge currently warns about first-page furniture and derives its document fallback from the first listed master. It recovered page numbers off from the generated file and page numbers on from the resave. Neither import recovered first-page suppression.

The ODT exporter continues to refuse this setting. The next step, if scheduled, is to resolve the first content paragraph's effective native master and follow its explicit successor. Restrict recognition to a two-master chain with identical supported geometry, a plain empty cover footer, one current decimal PAGE field on the successor and no competing assignments or restarts. Require both retained documents to recover the same layout before retesting export or browser acceptance.

The [retained ODT pair, PDFs and import report](https://github.com/iiankehn/slate-forge-web/tree/9adaf17ce3ade934087fe4ca6a568d277ac2b335/docs/fixtures/odt-cover-number) came from artifact 16632710876, SHA-256 `787de13d21cbf01febde4319da31d7f544784d4c8092e02c43a219207c0167ef`. The [probe source](https://github.com/iiankehn/slate-forge-web/tree/c9c0861118205497c3af1becbc085445a57960a6/scripts) is retained separately from production.
