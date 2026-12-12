# ODT cover numbering — [20261212-2036.371](https://github.com/iiankehn/slate-forge-web/releases/tag/20261212-2036.371)

ODT now preserves a hidden cover number and continuing decimal numbering in single-section paragraph reports without header or footer text. The first paragraph selects a blank-footer master whose successor has one current-page field. Reopen follows those native assignments even when Writer reverses declaration order. Other master chains, restarts and complex furniture remain outside this support.

[Focused native import checks](https://github.com/iiankehn/slate-forge-web/actions/runs/49021038199) covered both retained files. Independent and application Writer controls require two A4 pages, exact text, blank and 2 footers, current-file reopen and identical 144-DPI rendering. Browser and Node checks cover measured preview, download, reopen, saved reload, three exchanges and original, editable HTML and backup preservation.

[PR #94](https://github.com/iiankehn/slate-forge-web/pull/94) passed [PR checks](https://github.com/iiankehn/slate-forge-web/actions/runs/49021616260) and [main checks](https://github.com/iiankehn/slate-forge-web/actions/runs/49023236581). Each passed 898 Node tests, 20 tooling checks, 575 browser cases across five profiles and 67 LibreOffice Writer exchanges.

[Pages and live verification](https://github.com/iiankehn/slate-forge-web/actions/runs/49024845976) promoted artifact `16637677692` (50,287,820 bytes) from main run 49023236581, attempt 1, commit `2d32ba282eae673cc40074c128be239c75221b4f`. Archive SHA-256 `e3a44dae5f44cfe37db31318a837ef3c7bcdf76a453371b75e3725b761e7b989`. All 56 live shell and worker URLs matched. Worker cache digest `9ab91c042fb98525`.

The accepted PR source was `f513d6f5bc80677924d32e4b597fb89bbfe72904`. [Scope](FIRST_PAGE_NUMBERING.md).
