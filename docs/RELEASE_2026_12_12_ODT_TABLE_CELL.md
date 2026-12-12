# Native ODT table cell replacement — [20261212-2229.381](https://github.com/iiankehn/slate-forge-web/releases/tag/20261212-2229.381)

ODT export now preserves one plain-text replacement in one cell of a standalone unmerged table with automatic widths. The native table holds an inline deletion and insertion in that cell. Writer may give the two ranges separate IDs after resave. Accept All or Reject All resolves both in this isolated review.

The independent Writer witness checks all four editable cells, exact order, both decisions, current native reopen and identical 144-DPI output for pending, accepted and rejected files. The application control runs the same checks on exported content. [Independent witness](https://github.com/iiankehn/slate-forge-web/actions/runs/49032710494)

[PR #97](https://github.com/iiankehn/slate-forge-web/pull/97) passed [PR checks](https://github.com/iiankehn/slate-forge-web/actions/runs/49033044543) and [main checks](https://github.com/iiankehn/slate-forge-web/actions/runs/49034613704). Each passed 903 Node tests, 20 tooling checks, 590 browser cases across five profiles and 69 existing LibreOffice Writer exchanges plus the independent and application list and cell controls. These controls verify the current native files, both Writer decisions, the exact editable structure and text and identical 144-DPI source/resaved pixels for pending, accepted and rejected pages.

[Pages and live verification](https://github.com/iiankehn/slate-forge-web/actions/runs/49036013900) promoted artifact `16642077723` (50,288,876 bytes) from main run 49034613704, attempt 1, commit `bbb50dd3ba2364d76d6cf7a332824a5ddfdd7825`. Archive SHA-256 `3037b0d03d1931d9482144fa559e010a514af075c4ae9bd0044f1a411dcc66ab`. All 56 live shell and worker URLs matched. Worker cache digest `5192186e64e64102`.

The accepted PR source was `596f4f03077c7fdaf59af6577df32808bbea178f`. [Scope](ODT_CONTAINER_REVISIONS.md).
