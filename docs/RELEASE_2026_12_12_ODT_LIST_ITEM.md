# Native ODT list item replacement — [20261212-2151.377](https://github.com/iiankehn/slate-forge-web/releases/tag/20261212-2151.377)

Native ODT export now carries a tracked replacement of one interior item in a standalone flat bulleted list. The two list versions must have matching structure and paragraph design, plain text and unchanged neighboring items. The editor keeps its original structural history. The native copy carries a deletion and insertion inside the changed bullet.

Writer can assign separate IDs to those ranges. Use Accept All or Reject All on the isolated replacement to decide both together. Reopen reads the current native ranges. The optional complete Slate Forge review copy remains available for broader histories.

[Independent Writer witness](https://github.com/iiankehn/slate-forge-web/actions/runs/49028830919) · [Independent and application controls](https://github.com/iiankehn/slate-forge-web/actions/runs/49029038615)

[PR #96](https://github.com/iiankehn/slate-forge-web/pull/96) passed [PR checks](https://github.com/iiankehn/slate-forge-web/actions/runs/49029219044) and [main checks](https://github.com/iiankehn/slate-forge-web/actions/runs/49030789974). Each passed 901 Node tests, 20 tooling checks, 585 browser cases across five profiles and 69 existing LibreOffice Writer exchanges plus the independent and application list controls. Both controls verify the current native files, both Writer decisions, editable ordered content and identical 144-DPI source/resaved pixels for pending, accepted and rejected pages.

[Pages and live verification](https://github.com/iiankehn/slate-forge-web/actions/runs/49032361444) promoted artifact `16640678300` (50,288,537 bytes) from main run 49030789974, attempt 1, commit `176e8ed95002622e7ee4965e27f4a81ef7d5365f`. Archive SHA-256 `b26b5a9be851ec59c469e3b5882cfc0e39afed88bc8a5d1700adee536c35e4f3`. All 56 live shell and worker URLs matched. Worker cache digest `ae87b79a823e9834`.

The accepted PR source was `9f2fdd61f87256c9396f1bf0dcd248fe435c9f42`. [Scope](ODT_CONTAINER_REVISIONS.md).
