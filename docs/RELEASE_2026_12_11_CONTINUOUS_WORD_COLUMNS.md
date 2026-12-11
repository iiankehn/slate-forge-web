# Continuous nested Word columns — 20261211-0533.303

[Release](https://github.com/iiankehn/slate-forge-web/releases/tag/20261211-0533.303) adds bounded continuous nested DOCX columns. A text-only balanced child may vary column count inside a single-column parent with identical paper, uniform margins, orientation, furniture and numbering. Entry and parent restoration remain continuous. Original editor/HTML/backup hierarchy is unchanged; native Word reopens flat runs. [Scope and limits](CONTINUOUS_NESTED_WORD_COLUMNS.md).

Accepted PR source `d1fa3b0a6a9e0eeacaef62e79b35ad45de6cf72c` passed CI 48720222592; runtime `44c32f747158358b6566c0a8ea6b476fa72bce8f` passed main CI 48721557437. Both passed 860 Node tests, 20 tooling checks, all 435 browser cases without flaky results and 32 actual LibreOffice exchanges. Pages 48764025008 promoted exact artifact 16490408851 (50,283,795 bytes), SHA-256 `c465b7b8d7ed28d5df2ce9210f4be1b0b5d0c30c0b319a66094ccfecf044b86b`. All 56 live shell/worker URLs and cache `581d521655aab3bd` match.

Three new Node cases cover two/three-column plans, exact native continuous break types, three sanitized DOCX exchanges, original preservation and refusal bounds. The five-profile browser journey checks saved nesting, one measured page before/after actual Word download/reopen, native 1/2/1 columns and unchanged stored originals.

The new Office control retains its authored nested model, derived from an existing raw text seed with source pagination deliberately cleared. It requires one portrait page, balanced 1/2/1 runs, no new-page boundaries after Writer resave, unchanged text and strict 144-DPI source/resaved Word pixel equality. The generated Word document is the render reference; cross-format ODT/Word pixel equivalence is not claimed. All prior 31 cases remain required; no render policy was weakened.

Build identity derives from main run 48721557437's UTC creation timestamp and run number 303. Pages promoted the exact successful artifact without rebuilding. GitHub executed routine suites/build/browser/Office/live checks. Local work was source editing/review and syntax/whitespace checks. Documentation-only closure needs no deployment. No watcher remains.

Geometry-changing continuous scopes, multicolumn parents, objects/notes/canvases, explicit pagination, deeper continuous nesting, native review/numbering/clearing and sequential Word flow remain limited. Capacity expansion stays deferred; storage/schema/backup identifiers, fonts, origins, icons and mobile behavior are preserved.

[PR checks](https://github.com/iiankehn/slate-forge-web/actions/runs/48720222592) · [Main checks](https://github.com/iiankehn/slate-forge-web/actions/runs/48721557437) · [Pages/live](https://github.com/iiankehn/slate-forge-web/actions/runs/48764025008)
