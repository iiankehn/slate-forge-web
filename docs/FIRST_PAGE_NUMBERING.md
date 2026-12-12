# Hide the first page number

In Page Design, turn on **Page numbers** and **Hide the first page number**. The cover has no number. Counting continues, so the second page displays 2. Measured preview and the paged editor follow the same setting.

Use a single section with decimal numbering and a number-only footer for DOCX. The default footer uses a native PAGE field, and the first-page footer is explicitly blank. The importer accepts that current native combination and ignores inactive even-footer references. Active even-page furniture, distinct first-page content, restarts and complex first-page variants retain the existing import fallback.

The optional document layout setting is preserved by editable HTML and workspace backups. For ODT, use a single section of direct paragraphs, decimal numbering, an optional shared plain running header, no footer text and no tracked changes.

An independent native witness and the application-generated report both retained two portrait pages, printed a blank cover footer followed by 2, and rendered identical generated/resaved 144-DPI pixels. The application control also verified current-file native import for both DOCX files. [Independent Writer control](https://github.com/iiankehn/slate-forge-web/actions/runs/49002432250) · [Application Writer control](https://github.com/iiankehn/slate-forge-web/actions/runs/49002709144)

[Published verification for 20261212-1737.363](RELEASE_2026_12_12_FIRST_PAGE_NUMBERING.md).

## Shared running header

Enter plain header text in Page Design to print it on both the cover and subsequent pages. The DOCX exporter writes matching first and default header parts. Native import requires the same plain text in both parts and retains it as the single running header in the existing layout model.

The independent and application Writer controls cover the same header on both pages, blank and 2 footers, two-page body text and geometry, identical generated/resaved 144-DPI pixels and current-file native reopen. Browser coverage checks measured preview, native download, reopen and saved reload. Node coverage checks three native exchanges, HTML, backups and original preservation, plus the existing fallback for different first-page header text. [Independent Writer control](https://github.com/iiankehn/slate-forge-web/actions/runs/49006956596) · [Application Writer control](https://github.com/iiankehn/slate-forge-web/actions/runs/49006883104)

[Published verification for 20261212-1818.366](RELEASE_2026_12_12_FIRST_PAGE_RUNNING_HEADER.md).

## ODT cover-number diagnostic

An independent ODT witness assigned the first body paragraph to a `Cover` master. Its footer was empty, and its `style:next-style-name` pointed to the `Standard` master, which had one current-page field. Both masters shared the same A4 page layout. Writer preserved the explicit assignment and successor link, two portrait pages of 595.30 × 841.89 points, the cover and report text, blank and 2 footers, and identical 144-DPI pixels. The [GitHub control](https://github.com/iiankehn/slate-forge-web/actions/runs/49011103433) failed native reopen.

The generated file defines Cover before Standard. Writer reverses that order on resave while retaining the paragraph's explicit assignment to Cover. Before PR #94, Slate Forge warned about first-page furniture and derived its document fallback from the first listed master. It recovered page numbers off from the generated file and page numbers on from the resave. Neither import recovered first-page suppression.

The [retained ODT pair, PDFs and import report](https://github.com/iiankehn/slate-forge-web/tree/9adaf17ce3ade934087fe4ca6a568d277ac2b335/docs/fixtures/odt-cover-number) came from artifact 16632710876, SHA-256 `787de13d21cbf01febde4319da31d7f544784d4c8092e02c43a219207c0167ef`. The [probe source](https://github.com/iiankehn/slate-forge-web/tree/c9c0861118205497c3af1becbc085445a57960a6/scripts) is retained separately from production.

## Native ODT cover numbering

The first paragraph selects the cover master through its effective paragraph style. That master has a single empty footer paragraph and explicitly names the second master, which supplies the current decimal page field. Both use the same supported single-column page layout. Reopen follows those links regardless of master order or names. It ignores the cached page value. Competing assignments, restarts, extra masters and complex furniture do not qualify.

The original witness pair remains byte-for-byte in `test/fixtures/odt-cover-number`. The Writer control uses the same XML with the mimetype entry stored uncompressed for ODF packaging. The independent and application controls check the blank cover and visible 2, A4 geometry, body text, native reopen and identical 144-DPI pixels. Browser checks cover measured preview, download, reopen, saved reload and preservation of the original. Three native exchanges also check HTML and backups.

[Published verification for 20261212-2036.371](RELEASE_2026_12_12_ODT_COVER_NUMBER.md).

## Shared running header in ODT

ODT writes the same plain header to the cover and normal masters. Native import requires matching text and paragraph style on both masters. A first-page-only header, distinct text, alternate headers or formatted runs use the existing fallback. Use a single line with ordinary spaces.

The independent and application Writer controls require the header above the body on both A4 pages, exact body text, blank and 2 footers, native reopen and identical 144-DPI pixels. [Published verification for 20261212-2110.374](RELEASE_2026_12_12_ODT_COVER_HEADER.md).
