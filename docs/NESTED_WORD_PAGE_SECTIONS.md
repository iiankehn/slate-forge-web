# Nested Word page sections

This is resumed compatibility development, extending the accepted GA baseline. Previously DOCX export refused nested paper/margin overrides and silently discarded other nested layout boundaries. Word has flat sections, so supported direct child scopes now expand into ordered native runs with parent layout restored for following content. The editor tree, HTML and workspace backups remain nested and unchanged; native Word reopening produces flat sections representing current page design.

Scope: named A4/Letter/Legal paper, existing uniform 5–50 mm margins, portrait/landscape, one to three balanced columns, inherited numbering and simple text furniture, at nested new-page boundaries. Parent restarts occur only on the first emitted run. A terminal child emits no phantom restoration page. Up to eight section levels and 100 expanded runs are bounded before output.

Sequential flow, continuous nested boundaries, nested numbering/restart/style overrides, explicit nested furniture clearing, scopes embedded inside lists/tables/quotations, and nested layout with review history remain refused. Keep ODT/HTML or backups for those representations and exact tree preservation. No new storage schema, backup envelope, font, icon, origin or mobile change. Capacity expansion stays deferred.

Regressions cover parent restoration, columns/furniture, native sanitized repeated exchanges, source immutability, refusal boundaries, terminal children and restart events. Existing geometry regressions are upgraded from refusal to native round-trip assertions. The browser journey covers nested save/reload, five measured preview pages, actual Word download/reopen and preservation of the original tree.

The new Office control takes the existing independently transformed raw A4/Letter/A4 ODT seed, constructs and retains a nested editor model with two-column parent → one-column child → two-column parent, exports DOCX, then requires three native geometry runs after actual Writer resave and strict 144-DPI source/resaved Word pixel equality. This is a generated Word render reference, not cross-format ODT/Word pixel equivalence. Original schema checks and all existing probes remain required.

Published as [20261211-0449.300](https://github.com/iiankehn/slate-forge-web/releases/tag/20261211-0449.300). Accepted PR source `a68dc834c53d5c95285d822dd93a236b45909290` passed CI 48714446595; runtime `879fc72b09f809baef0f9f776b8e7a6b526ce883` passed main CI 48716066536. Both passed 857 Node tests, 20 tooling checks, all 430 browser cases without flaky results and 31 actual LibreOffice exchanges. Pages 48717593953 promoted exact artifact 16488407843 (50,283,543 bytes), SHA-256 `a15c2dd7e31b299024a4526f9427b44127d11510884ed1e550260cacf46317fa`. All 56 live shell/worker URLs and cache `66cb1ec0527ebcff` match.

The later [continuous nested columns extension](CONTINUOUS_NESTED_WORD_COLUMNS.md) supports text-only matching-design scopes inside a single-column parent. Broader continuous scopes retain the limits above.

The later [nested furniture extension](NESTED_WORD_FURNITURE.md) supports clearing header/footer text and overriding field visibility at nested new-page boundaries. Nested restart/style and changed continuous-furniture limits remain.

The later [nested Word style extension](NESTED_WORD_NUMBER_STYLES.md) supports style overrides at nested new-page boundaries with parent restoration. Changed continuous styles and nested restarts retain their limits.

The later [nested Word restart extension](NESTED_WORD_RESTARTS.md) supports direct new-page child events and continued parent numbering in Word/preview. ODT retains top-level restarts only; continuous/embedded events remain refused.
