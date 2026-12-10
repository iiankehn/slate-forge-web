# Complete PDF backup maintenance — 20261210-1129.282

[Release](https://github.com/iiankehn/slate-forge-web/releases/tag/20261210-1129.282) fixes an export/restore mismatch after interrupted PDF saves. The journal can expose a recovered draft alongside the committed original; complete export includes both. Export previously checked individual PDFs and the 120 MB envelope but could emit an aggregate above the 40 MB PDF restore limit. ZIP/encrypted export now refuses before creating that invalid archive and explains how to export PDFs separately. No copy is silently omitted or purged. See [diagnosis](PDF_BACKUP_ROUNDTRIP.md).

Accepted PR source `8f66a55bed85acb08f7d9e7d89e938b716e56863` passed CI 48534109070; runtime `aa4bd06464b4efe0ea59b85c093a5df8c6d6a594` passed main CI 48535864807. Both passed 847 Node tests, 20 tooling checks, all 405 browser cases without flaky results and 30 actual LibreOffice exchanges. Pages 48537741002 promoted exact artifact 16401355339 (50,282,583 bytes), archive SHA-256 `c93c9a533f9837f7fcf056073d057139c4d0077cf21107c7ce8a16c8bc49d18a`. All 56 live shell/worker URLs and cache `d66220f201e0374c` match.

The new regression uses the real tool store/journal with two 20 MB copies. It round trips both bytes and edit models at the exact boundary, then adds another small saved PDF and requires refusal plus exact preservation of committed bytes/models and the journal. The large fixture checks storage/backup transport; existing rendered-PDF browser journeys cover actual PDF editing/reopening separately. No assertion, retry policy or Office tolerance was relaxed.

Build identity derives from main run 48535864807's UTC creation timestamp and run number 282; the tag points to the runtime above. Pages promoted the exact successful main artifact without rebuilding. Documentation-only closure requires no new runtime deployment.

Scope remains the agreed GA support matrix. Capacity expansion is deferred. No limit, format, storage/schema, font, dependency, npm version, origin, private Site, icon or mobile behavior changed. Routine execution ran in Actions; local work was source review/editing and syntax/whitespace checks. No background watcher remains.

[PR checks](https://github.com/iiankehn/slate-forge-web/actions/runs/48534109070) · [Main checks](https://github.com/iiankehn/slate-forge-web/actions/runs/48535864807) · [Pages/live verification](https://github.com/iiankehn/slate-forge-web/actions/runs/48537741002)
