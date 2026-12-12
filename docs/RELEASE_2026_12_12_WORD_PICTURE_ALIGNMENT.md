# Word inline picture alignment — [20261212-1610.354](https://github.com/iiankehn/slate-forge-web/releases/tag/20261212-1610.354)

Direct inline rectangular PNG and JPEG pictures can now use center or right alignment at 15–99% of column width in matching continuous nested Word columns without wrapping.

Four independent Writer controls verify aligned PDF placement, unchanged extent with the existing 317 EMU bound, pixel equality at 144 DPI, text, one-page parent restoration and native reopen. Writer saves right alignment as logical end alignment. The importer recovers right alignment and the authored width. [Centered PNG](https://github.com/iiankehn/slate-forge-web/actions/runs/48994124920) · [Centered JPEG](https://github.com/iiankehn/slate-forge-web/actions/runs/48994127493) · [Right PNG](https://github.com/iiankehn/slate-forge-web/actions/runs/48994274214) · [Right JPEG](https://github.com/iiankehn/slate-forge-web/actions/runs/48994276584)

Browser coverage measures horizontal alignment before download and after native reopen and saved reload. Repeated exchanges check the original model, HTML and backup.

[PR #90](https://github.com/iiankehn/slate-forge-web/pull/90) passed [PR checks](https://github.com/iiankehn/slate-forge-web/actions/runs/48994472947) and [main checks](https://github.com/iiankehn/slate-forge-web/actions/runs/48995928836). Each passed 891 Node tests, 20 tooling checks, 555 browser cases across five profiles and 62 LibreOffice Writer exchanges.

[Pages and live verification](https://github.com/iiankehn/slate-forge-web/actions/runs/48997524880) promoted artifact `16625138990` (50,286,221 bytes) from main run 48995928836, attempt 1, commit `c1680ea310aa336f8ffdf3b37fc482a73046bd24`. Archive SHA-256 `274436bf1e3974412f94476b445d4ee1e8bb07d4cdb560978e5acf73e4562b1c`. All 56 live shell and worker URLs matched. Worker cache digest `19717eed60c8cd5a`.

The accepted PR source was `501ff53669dc30a26def36939b1a8e2d63efa80e`. [Scope](CONTINUOUS_NESTED_WORD_PICTURES.md#centered-and-right-aligned-inline-pictures).
