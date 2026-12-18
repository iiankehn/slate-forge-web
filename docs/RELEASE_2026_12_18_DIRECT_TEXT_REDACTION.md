# Direct text redaction

The two-step workflow below was superseded by [one-action text redaction](RELEASE_2026_12_18_APPLY_TEXT_REDACTION.md).

Select text within one editor text block and choose **Review → Redact text**. The temporary mark is visible on the original without opening a dialog. **Review redactions** removes the marked content from a separate copy and retains the explicit review requirement before DOCX, ODT or HTML export. With a caret and no range, Redact text opens the existing manual copy workflow. Marks clear when the original changes or closes. Complex selections use existing manual controls. PDF and scan tools use their separate workflows. See [editable redaction](EDITABLE_REDACTION.md).

The browser test sets a text selection in the actual editor, then uses the ribbon by click or phone tap. It checks that no dialog opens when marking, edits invalidate marks, manual redaction remains available, exporting requires review and the original survives reload. It scans all uncompressed parts of the downloaded DOCX and ODT and the complete downloaded HTML for the selected text. It verifies the replacement in each body. Native selection handles on a physical phone were outside this check.

[PR #108](https://github.com/iiankehn/slate-forge-web/pull/108) passed the [full PR gate](https://github.com/iiankehn/slate-forge-web/actions/runs/50220408814). The [full main gate](https://github.com/iiankehn/slate-forge-web/actions/runs/50222446806) verified merged source `1aeb1bf7491117ad99ece61fc1b9872f322b1f3e`. Both passed the production build, 906 Node tests, 22 policy tests, 620 browser cases across five profiles without retries or skips, and the Office exchange job.

[20261218-0408.421](https://github.com/iiankehn/slate-forge-web/releases/tag/20261218-0408.421) promoted verified main artifact `17194830779` with archive SHA-256 `6ae3b340bb56f48ee350dd64b70bb3ce7fed8d5cd2f63e6f539655435eb20c0e`. The [Pages run](https://github.com/iiankehn/slate-forge-web/actions/runs/50224264800) matched all 56 live shell and worker URLs and verified cache `69682258880d85d6` on its first check.
