# Review-aware table of contents

The live reference index used raw heading `textContent`, so a tracked replacement displayed both deleted and current wording in generated table-of-contents entries. Outline and other reading tools already use current text. A duplicate/stale caption is reachable by importing a supported reviewed heading and inserting or reopening a table of contents.

Reference titles now use the shared current-body extractor before the existing 240-character limit and empty-title fallback. Original heading text, marks and review history stay intact; heading positions, reference numbers and native support boundaries are unchanged.

The Node regression checks paired Unicode heading revisions, an all-deleted title, live cache refresh, Reject and undo. The five-profile browser journey imports a reviewed contents document, saves/reloads, navigates to the original heading position, rejects/undoes the replacement and checks an actual downloaded HTML copy while preserving removed wording in the source heading.

No matrix, format/schema, capacity, dependency, font, origin, icon or mobile expansion. Published as [20261211-0219.295](https://github.com/iiankehn/slate-forge-web/releases/tag/20261211-0219.295). Accepted PR source `128fb67390b122a1804d734699e3e8ed15902bd9` passed CI 48695851848; runtime `231678b55cf0ae83a11331470b731c981ab434ba` passed main CI 48697164952. Both passed 853 Node tests, 20 tooling checks, all 425 browser cases without flaky results and 30 actual LibreOffice exchanges. Pages 48698553079 promoted exact artifact 16479813877 (50,282,632 bytes), archive SHA-256 `1074e717597bb6a86798b2dde768fffdf142227458e7528fca77becc6df06a3b`. All 56 live shell/worker URLs and cache `6f27284135c54b19` match.
