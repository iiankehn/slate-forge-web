# Word inline picture widths — [20261212-1536.351](https://github.com/iiankehn/slate-forge-web/releases/tag/20261212-1536.351)

Direct left-aligned rectangular PNG and JPEG pictures can use whole percentages from 15% to 99% of a matching continuous nested Word column without text wrapping. Full-width pictures keep their previous path. Floating, page-positioned, shaped, non-left-aligned and embedded pictures remain outside this support.

The [PNG](https://github.com/iiankehn/slate-forge-web/actions/runs/48990413403) and [JPEG](https://github.com/iiankehn/slate-forge-web/actions/runs/48990565321) controls target 1724220 × 1149480 EMU at 60%. Nearest whole twips give 1724025 × 1149350 EMU in both generated and Writer-resaved DOCX. Both axes stay within the original 317 EMU limit with zero resave drift. Native reopen recovers 60%. The controls require one page, parent return, unchanged text and identical 144-DPI pixels. Regression coverage includes repeated exchanges, editor, HTML and backup preservation, measured browser preview, download, reopen and saved reload.

[PR #89](https://github.com/iiankehn/slate-forge-web/pull/89) passed [PR checks](https://github.com/iiankehn/slate-forge-web/actions/runs/48991080716) and [main checks](https://github.com/iiankehn/slate-forge-web/actions/runs/48992397260). Each passed 891 Node tests, 20 tooling checks, 535 browser cases across five profiles and 58 LibreOffice Writer exchanges.

[Pages and live verification](https://github.com/iiankehn/slate-forge-web/actions/runs/48993732053) promoted artifact `16624173214` (50,286,089 bytes) from main run 48992397260, attempt 1, commit `de72c31c338fbcad89ff47575ee503ec3a899793`. Archive SHA-256 `318222b7234b57fe8a6c559a9c2a89d9a1c62c5117dc37ae70827b20862d4921`. All 56 live shell and worker URLs matched. Worker cache digest `f84f9bb634d3a7ba`.

The accepted PR source was `6d0c80943f2829435be4e32730dc37bb5975478d`. [Scope](CONTINUOUS_NESTED_WORD_PICTURES.md#custom-width-native-exchange).
