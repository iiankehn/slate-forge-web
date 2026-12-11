# Continuous nested Word tables — 20261211-2012.321

[Release](https://github.com/iiankehn/slate-forge-web/releases/tag/20261211-2012.321) adds direct plain unmerged tables with automatic cell widths to compatible continuous nested DOCX columns. A single-column parent and matching page design remain required. Entry and parent restoration stay continuous. Originals retain editor/HTML/backup hierarchy; native Word reopens flat current runs. [Scope and limits](CONTINUOUS_NESTED_WORD_TABLES.md).

Accepted PR source `65cf877298d94979b6eaa7309885cbdab38e9bf2` passed CI 48864176307; runtime `646b4533d4cb47daf35b011b332597bb6c842daa` passed main CI 48866310832. Both passed 876 Node tests, 20 tooling checks, all 460 browser cases without flaky results and 40 actual LibreOffice exchanges. Pages 48868437663 promoted exact artifact 16565189353 (50,284,142 bytes), SHA-256 `5659a76b080afe39b5bea03367b30c9ac56f2bfbbe7d6e53868508501f8d1507`. All 56 live shell/worker URLs and cache `1fdfa826ca5bda13` match.

Three new Node cases cover two/three-column plans, table cells/order, three sanitized native exchanges, exact continuous types, parent restoration, source preservation and refusal bounds. The five-profile browser journey requires saved nesting, one measured page, intact table cells and fitting width, actual Word download/reopen, saved reload and unchanged stored originals.

The Office control authors a plain 2×2 table in the retained matching-design continuous model. Actual Writer resave must preserve one portrait page, balanced 1/2/1 native runs, continuous boundaries, a current 2×2 native table, all markers and strict generated/resaved Word pixel equality at 144 DPI. Generated Word is the reference; no cross-format pixel equivalence is claimed. Native table shape is checked independently of visible text. All earlier 39 cases remain required, with no weakened render policy.

Build identity derives from main run 48866310832's UTC creation timestamp and run number 321. Pages promoted the exact successful artifact without rebuilding. GitHub owns routine suites/build/browser/Office/live verification. Local work was source editing/review and syntax/whitespace checks. Documentation closure creates no runtime artifact and needs no deployment. No watcher remains.

Merged/custom-width or embedded tables, pictures/notes, inner scopes, native review history and explicit pagination retain refusal. Capacity expansion stays deferred; storage/schema/backup identifiers, fonts, origins, icon and mobile behavior are preserved.

[PR checks](https://github.com/iiankehn/slate-forge-web/actions/runs/48864176307) · [Main checks](https://github.com/iiankehn/slate-forge-web/actions/runs/48866310832) · [Pages/live](https://github.com/iiankehn/slate-forge-web/actions/runs/48868437663)
