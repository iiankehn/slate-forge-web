# Nested Word page sections

This is resumed compatibility development, extending the accepted GA baseline. Previously DOCX export refused nested paper/margin overrides and silently discarded other nested layout boundaries. Word has flat sections, so supported direct child scopes now expand into ordered native runs with parent layout restored for following content. The editor tree, HTML and workspace backups remain nested and unchanged; native Word reopening produces flat sections representing current page design.

Scope: named A4/Letter/Legal paper, existing uniform 5–50 mm margins, portrait/landscape, one to three balanced columns, inherited numbering and simple text furniture, at nested new-page boundaries. Parent restarts occur only on the first emitted run. A terminal child emits no phantom restoration page. Up to eight section levels and 100 expanded runs are bounded before output.

Sequential flow, continuous nested boundaries, nested numbering/restart/style overrides, explicit nested furniture clearing, scopes embedded inside lists/tables/quotations, and nested layout with review history remain refused. Keep ODT/HTML or backups for those representations and exact tree preservation. No new storage schema, backup envelope, font, icon, origin or mobile change. Capacity expansion stays deferred.

Regressions cover parent restoration, columns/furniture, native sanitized repeated exchanges, source immutability, refusal boundaries, terminal children and restart events. Existing geometry regressions are upgraded from refusal to native round-trip assertions. The browser journey covers nested save/reload, five measured preview pages, actual Word download/reopen and preservation of the original tree.

The new Office control takes the existing independently transformed raw A4/Letter/A4 ODT seed, constructs and retains a nested editor model with two-column parent → one-column child → two-column parent, exports DOCX, then requires three native geometry runs after actual Writer resave and strict 144-DPI source/resaved Word pixel equality. This is a generated Word render reference, not cross-format ODT/Word pixel equivalence. Original schema checks and all existing probes remain required.

Implementation is pending PR/main checks and exact-artifact Pages/live publication. Failed representations must be retained and repaired rather than weakening acceptance.
