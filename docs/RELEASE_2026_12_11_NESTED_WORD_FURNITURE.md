# Nested Word furniture — 20261211-1100.306

[Release](https://github.com/iiankehn/slate-forge-web/releases/tag/20261211-1100.306) adds nested new-page DOCX header/footer clearing and page-number visibility with parent restoration. Footer text clearing is independent of the field, hidden pages still count, and no restart is added. Original editor/HTML/backup hierarchy remains intact; native Word reopens flat runs. [Scope and limits](NESTED_WORD_FURNITURE.md).

Accepted PR source `67c79183c446b750b0e12e3e5c7bf52a5bc5eb52` passed CI 48767424817; runtime `4d3c6268719aad2f4d783380253f94d0f2f1dc8f` passed main CI 48768961458. Both passed 863 Node tests, 20 tooling checks, all 440 browser cases without flaky results and 33 actual LibreOffice exchanges. Pages 48770702287 promoted exact artifact 16514861258 (50,283,777 bytes), SHA-256 `33ce42a2fec1455f77f2bcffc983f6104ed28c22cc0b304b69e5a536991d5b1f`. All 56 live shell/worker URLs and cache `a07989fc474a3570` match.

Three new Node cases cover independent flags, both visibility directions, restoration, three sanitized native exchanges, explicit refusal bounds and source preservation. Two earlier refusal checks now assert native reopening. The five-profile browser journey verifies saved nesting, three measured pages, parent/blank/parent furniture, 1/hidden/3 numbering, actual Word download/reopen, saved reload and unchanged stored originals.

The new Office control independently clears the middle raw ODT master header/footer, including its field. The normalization step nests those imported runs without altering their furniture and retains the model. Actual Writer resave must keep portrait/landscape/portrait pages, common/blank/common furniture and shown/hidden/shown fields, with extracted 1/hidden/3 values. Strict 144-DPI generated/resaved Word pixel equality remains required. Generated Word is the reference; cross-format ODT/Word pixel equivalence is not claimed. All earlier 32 controls remain required; no render policy was weakened.

Build identity derives from main run 48768961458's UTC creation timestamp and run number 306. Pages promoted the exact successful artifact without rebuilding. GitHub owns routine suites/build/browser/Office/live verification. Local work was source editing/review and syntax/whitespace checks. Documentation closure creates no runtime artifact and needs no deployment. No watcher remains.

Changed continuous furniture, nested restart/style events, embedded scopes, native review history and sequential Word flow retain explicit limits. Capacity expansion stays deferred; storage/schema/backup identifiers, fonts, origins, icon and mobile behavior are preserved.

[PR checks](https://github.com/iiankehn/slate-forge-web/actions/runs/48767424817) · [Main checks](https://github.com/iiankehn/slate-forge-web/actions/runs/48768961458) · [Pages/live](https://github.com/iiankehn/slate-forge-web/actions/runs/48770702287)
