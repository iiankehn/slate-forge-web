# Slate Forge features

Slate Forge brings word processing, document design and PDF tools into a browser-based workspace. It is free to use, works without an account, and stores documents on the local device.

[Open the editor](https://slate-web.iiankehn.com/) · [User guide](https://slate-web.iiankehn.com/help.html) · [General availability support matrix](GA_SUPPORT_MATRIX.md)

## Writing and formatting

- Write and format rich-text documents with headings, fonts, sizes, text colors, highlighting, alignment, lists, links, symbols and paragraph controls.
- Insert and format images and tables, including supported image wrapping, cropping, table styles and merged cells.
- Find and replace text, navigate headings and pages, view document statistics, set writing goals and use focus mode.
- Add a table of contents, footnotes or endnotes, page numbers, headers and footers, and section layouts.
- Choose continuous or paged editing, preview pages, and print or save to PDF.

## Document design

- Apply document styles or start from built-in templates, including letters, reports and creative documents.
- Create editable design canvases using text, shapes, images, lines, arrows and drawing tools.
- Position, resize, rotate, group, align and order objects inside a canvas; use layers, guides and snapping.
- Set paper size, orientation, supported margins and columns. Design output and editing previews have documented layout boundaries.

## Workspace and personalization

- Create, open, rename and organize locally saved documents; search the full document library, reuse saved templates and recover recently deleted items.
- Use File Home for blank documents, imports, recent work and templates. Documents is the full searchable library.
- Start with Essentials for everyday editing or switch to Expanded for specialist tools. Command search can reach tools in either mode.
- Customize themes, accent colors, screen-only dark paper and the default editing view in File → Settings.
- The skippable first-run experience introduces key capabilities and previews personalization as you choose it. The quick tour is optional, and setup can be replayed from Help & setup.

## PDF, forms and scanned documents

- Open supported PDFs and add annotations, highlights, text, ink, form entries and supported page changes.
- Create and fill editable form fields, prepare password-protected copies and use supported signature workflows.
- Extract text from images or PDF pages with local OCR, correct the recognition draft and create an editable document.
- Prepare separately redacted sharing copies when sensitive content needs to be omitted. Review the result before sharing.

PDF editing is bounded: it does not provide universal page-text reflow, every XFA form behavior or certificate trust verification. OCR output needs review. See [redaction guidance](REDACTION.md) for the difference between a redacted copy and an editable original.

## Review and document exchange

- Add comments, review tracked changes, accept or reject supported edits, and compare documents.
- Import and export supported DOCX, ODT, HTML and plain-text content; prepare print/PDF output or independent workspace backups.
- Supported native formatting, page settings, images, tables, sections, review history and design objects vary by file format and workflow. Complex imported documents may change or be refused rather than silently represented as fully compatible.

See the [support matrix](GA_SUPPORT_MATRIX.md) and [compatibility inventory](COMPATIBILITY_INVENTORY.md) for precise boundaries. Slate Forge does not promise universal Microsoft Word, LibreOffice or PDF fidelity.

## Device saving, backups and offline use

- Automatic device saving and session continuity keep ordinary work available in the same browser profile.
- Download complete workspace backups, optionally protected with a password, and restore them explicitly.
- Enable optional encrypted local recovery and keep its recovery code separately.
- Prepare optional PDF and OCR components for offline use. The app checks for updates automatically when it can connect and protects outstanding saves before applying them.

Documents are stored in the browser profile, not synchronized to a cloud account. Browser data clearing, eviction, private browsing, quota limits or device loss can remove local data. Keep independent backups, especially for important documents. Ordinary device-saved work is not encrypted by default.

## Devices and accessibility

Slate Forge supports responsive desktop, tablet and phone layouts in compatible browsers. Keyboard navigation, accessible labels and focus behavior are tested. Platform installation, file handlers, dictionaries, printers, assistive technology and physical-device behavior vary. See [device QA](DEVICE_QA.md) and [release acceptance](GA_ACCEPTANCE.md) for the scope of verification.
