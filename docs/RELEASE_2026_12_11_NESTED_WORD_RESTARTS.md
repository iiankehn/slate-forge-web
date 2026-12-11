# Nested Word restarts — 20261211-1236.314

[Release](https://github.com/iiankehn/slate-forge-web/releases/tag/20261211-1236.314) adds restart events in direct nested new-page Word scopes and measured preview. Hidden pages count, parent return continues the child counter without replaying the parent event, and the innermost restart wins at a shared leading boundary. Originals retain editor/HTML/backup hierarchy; native Word reopens flat current runs. [Scope and limits](NESTED_WORD_RESTARTS.md).

Accepted PR source `ad91bd8f70f8b8dd9cf00dde030dd87dfe1a010b` passed CI 48782112530; runtime `75d252cc1461b21a4018056e7d3fa5265a061e54` passed main CI 48783884606. Both passed 869 Node tests, 20 tooling checks, all 450 browser cases without flaky results and 38 actual LibreOffice exchanges. Pages 48785593280 promoted exact artifact 16521348927 (50,283,958 bytes), SHA-256 `e8f21f6ad6efea28c5760056f06a570062e8aaf3a2d563873e8df68b01356744`. All 56 live shell/worker URLs and cache `0923a8b5b16dee63` match.

Three new Node cases cover one-time events, shared-boundary precedence, three sanitized native exchanges, hidden styled child counts, physical preview pages, source preservation and refusal bounds. Existing refusal checks now distinguish supported Word from still-refused ODT/continuous cases. The five-profile browser journey requires parent start 49, hidden child restart 7, parent return 8, physical pages 1–3, saved nesting, native Word download/reopen, saved reload and unchanged stored originals.

The Office control independently authors raw 1/hidden-restart-7/8 numbering, then nests imported runs without changing their events. Source XML and the nested model are retained. Actual Writer resave must preserve three portrait/landscape/portrait pages, absent/7/absent starts, shown/hidden/shown fields and extracted 1/hidden/8 footer values. Strict generated/resaved Word pixel equality at 144 DPI remains required. Generated Word is the reference; no cross-format pixel equivalence is claimed. All earlier 37 controls remain required, with no weakened render policy.

Build identity derives from main run 48783884606's UTC creation timestamp and run number 314. Pages promoted the exact successful artifact without rebuilding. GitHub owns routine suites/build/browser/Office/live verification. Local work was source editing/review and syntax/whitespace checks. Documentation closure creates no runtime artifact and needs no deployment. No watcher remains.

ODT still requires top-level restart boundaries. Continuous/embedded restarts, native review history and sequential Word flow remain limited. Capacity expansion stays deferred; storage/schema/backup identifiers, fonts, origins, icon and mobile behavior are preserved.

[PR checks](https://github.com/iiankehn/slate-forge-web/actions/runs/48782112530) · [Main checks](https://github.com/iiankehn/slate-forge-web/actions/runs/48783884606) · [Pages/live](https://github.com/iiankehn/slate-forge-web/actions/runs/48785593280)
