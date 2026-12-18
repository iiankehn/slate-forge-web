# Apply text redaction in the editor

One **Review → Redact text** activation removes supported selected text from a separate sanitized editable copy. Slate Forge saves and opens the copy and confirms the original stays available. Export is optional. The existing manual flow handles a caret with no selection, and PDF and scan redaction keep their separate workflows. See [editor redaction](EDITABLE_REDACTION.md).

The browser tests applied redaction through pointer, emulated phone tap and keyboard. They inspected the stored copy and untouched source, reopened the copy from device storage with zero downloads, and checked undo, clipboard and later DOCX, ODT and HTML downloads. An injected device quota failure left the original open with no copy saved. Retrying after the failure cleared saved and opened the copy. Native iPhone selection handles were outside browser verification.

[PR #109](https://github.com/iiankehn/slate-forge-web/pull/109) passed [PR run 50226907316](https://github.com/iiankehn/slate-forge-web/actions/runs/50226907316). [Main run 50228905641](https://github.com/iiankehn/slate-forge-web/actions/runs/50228905641) verified source `f26523bb04c98ca35abf0ef429a767ac56844188`, including 906 Node tests, 22 policy checks, 625 browser scenarios across five profiles and Office exchange.

[Release 20261218-0500.424](https://github.com/iiankehn/slate-forge-web/releases/tag/20261218-0500.424) promoted main artifact `17196833136`, archive SHA-256 `e2ab129f24ee6455aaeb627b8f48f4897981a01f2dfff69363c3f39f69eaa0d5`. [Pages run 50231058578](https://github.com/iiankehn/slate-forge-web/actions/runs/50231058578) matched 63 live URLs and worker cache `304b394c87ff9296` on its first check.
