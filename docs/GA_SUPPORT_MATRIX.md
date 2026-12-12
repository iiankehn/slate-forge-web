# GA supported-workflow baseline — December 10, 2026

> December 11 scope update: the user resumed substantive compatibility development beyond this accepted GA baseline. See [current roadmap](ROADMAP.md) and [compatibility inventory](COMPATIBILITY_INVENTORY.md). Historical matrix-only reconciliation below no longer freezes the broader backlog; capacity expansion remains deferred.

This is the user-confirmed GA scope, derived from the implemented product and accepted evidence. GA 1.0.0 is accepted and published for this matrix; it is not a promise of universal file fidelity. Previously delivered features remain available; this matrix does not remove them. The [compatibility inventory](COMPATIBILITY_INVENTORY.md) remains authoritative for individual native dialects and refusal cases. The [readiness register](GA_READINESS.md) records closure of all finite release tasks.

| Area | Delivery status | Supported GA baseline | Evidence already present | Boundary / treatment |
| --- | --- | --- | --- | --- |
| Writing and formatting | Accepted | Native editable document, selected text/paragraph formatting, links, images, tables, search, outline, page navigation, goals and undo/redo | Formatting/link/search/selection/outline/page browser scenarios; `formatting-state`, text-color, editor/review and page-navigation regressions | No new ribbon redesign or optional command expansion is required. Reproducible failures in these workflows are blockers. |
| Workspace and templates | Accepted | Document discovery, independent documents, saved templates, rename/delete/reuse and automatic reload persistence | Workspace-home/saved-template/device-storage regressions; template/discovery/reload browser journeys | Local browser/profile storage; no account sync. Existing origins/identifiers and originals must be preserved. |
| Saving and recovery | Accepted | Queued device writes, tab cache, explicit save warnings, complete ZIP/encrypted backup/restore, optional encrypted local recovery | Device storage, save-drain, recovery, capacity, encrypted/workspace/PDF/OCR backup regressions; real rendered-PDF ZIP and encrypted-download browser restore | No data-loss or silent-corruption exception is acceptable. Eviction/private browsing/device loss are disclosed browser-storage limits, not a cloud-backup promise. |
| HTML and text | Accepted | Sanitized supported HTML import/export, editable retained content and plain-text copies | HTML/file-safety/document regressions; actual HTML download/reopen and original-preservation browser flows | Imported HTML is sanitized; text has no formatting; HTML is continuous rather than exact physical pagination. |
| DOCX content and layout | Accepted | Common supported formatting/tables/images, native top-level equal-column sections, supported furniture/numbering and paper/margins | Native Word/import/export regressions, browser downloads/reopen, actual DOCX resave controls | Nested Word overrides, sequential export, arbitrary/complex foreign layout and drawing effects keep explicit limits. A fallback/refusal is not advertised as exact native parity. |
| ODT content and layout | Accepted | Supported text/tables/images and native sections, scoped ODT inheritance, sequential bounded text flow, supported furniture/numbering and paper/margins | Raw-master/native import/export regressions, browser downloads/reopen and independent raw/normalized/resaved Office controls | Custom paper, asymmetric/out-of-range margins, first/even/complex furniture and unsupported nested master/history cases remain bounded. |
| Named paper and uniform margins | Accepted | A4/Letter/Legal, portrait/landscape and uniform 5–50 mm numeric margins | PRs #41/#63–#65; paper/margin/section/media regressions, measured browser previews and exact Office controls | Existing defaults unchanged. Word uses integral twips; repeated exchanges must not drift. Arbitrary paper and asymmetric margins are not newly promised for GA. |
| Review exchange | Accepted | Supported native Word layer and ODT inline/whole-paragraph/list/table/boundary suggestions; broader supported history through explicit retained Slate Forge formats/backups | Native/retained review regressions and browser accept/reject/undo/download/reload cases; retained failed external row-history controls | Retained snapshots can include deleted/source data and are not native foreign-editor history. External edits import current native content. Missing previous formatting cannot be invented for Reject. |
| Design canvases | Accepted | Preview-only, retained-original and bounded native Word/ODF object modes, including delivered pictures/paths/groups/transforms | Canvas/native-design regressions, browser current-file-edit/download/reload scenarios and retained actual-editor fixtures | Native effects/compositing, unsupported matrices/mirrored text, curves and minimum-frame cases stay explicit. Original retention can include hidden layers and uncropped images. |
| PDF and forms | Accepted | Existing bounded annotations/forms/text replacement, saved PDFs, signatures and reviewed local XFA handling | PDF/form/signature/XFA/font regressions; rendered edit, signature, direction/font and 250-page browser flows | No full PDF reflow, universal XFA/script support, certificate trust/revocation or finished LTV/archive claim. Text replacement is not redaction. |
| OCR | Accepted | Local prepared OCR components, editable/correctable drafts and backup inclusion | OCR/draft/backup regressions and offline recognition browser journey | Correction is required; recognition accuracy for arbitrary scans is not guaranteed. |
| Redacted sharing | Accepted | Fresh flattened image-only PDF copies or separately sanitized editable DOCX/ODT/HTML content removal | Redaction/editable-sharing regressions and real output browser workflows | Originals, undo/history/backups/recovery are unchanged and may contain removed information. Review output; no automatic sensitive-content discovery or arbitrary editable PDF reconstruction is claimed. |
| Offline, updates and installation | Accepted | Cached shell, prepared optional components, save-aware automatic updates, capability-based installation instructions | App-update/worker/static regressions; A→B multi-tab update/offline and prepared OCR browser journeys | Browser eviction/permissions still apply. Desktop Firefox tab use is supported without promising native PWA installation. OS file handling/printing/dictionaries depend on the platform. |
| Accessibility and mobile | Accepted | Current keyboard/label/focus behavior, existing responsive layouts and safe-area protection | Automated axe journey, five browser profiles, simulated safe-area/rotation and keyboard scenarios | These checks do not certify all physical devices, screen readers or printers. No new manual-device gate is invented. Actual reported failures remain actionable. |

## December 11 reconciliation

All 14 baseline areas above are accepted within their stated boundaries. GA-01, GA-02 and GA-03 are closed in the [readiness register](GA_READINESS.md). The matrix is the checklist; its broad area names are not a backlog of optional refinements. No open implementation requirement, GitHub issue or PR was recorded in this reconciliation.

Current live build [20261211-0219.295](https://github.com/iiankehn/slate-forge-web/releases/tag/20261211-0219.295) retains the accepted baseline. Its full gates passed 853 Node tests, 20 tooling checks, 425 browser cases with zero flaky results and 30 LibreOffice exchanges; exact-artifact Pages/live verification passed. [Provenance](RELEASE_2026_12_11_REVIEW_CONTENTS.md). This reuses existing evidence, without rerunning unchanged suites or claiming broader device/editor certification.

The user reaffirmed matrix-only work on December 11 and stopped open-ended audits. New code requires an explicit matrix requirement and a concrete demonstrated failure against it, with bounded acceptance criteria. Missing coverage alone, adjacent command refinements and known unsupported inventory families do not create unfinished matrix work. Capacity changes remain deferred. No new app release is needed for this reconciliation.

## Agreed scope and accepted evidence

On December 10, 2026 the user confirmed: “Let’s stick to the support matrix for now and only that.” The matrix is the agreed GA scope. Work beyond it is excluded unless the user explicitly changes that scope; maintain reproducible defects within the supported workflows.

Runtime `2726fd5abc4e084a0d7d99f4ad40fb9818a82071` is tagged [v1.0.0](https://github.com/iiankehn/slate-forge-web/releases/tag/v1.0.0). Accepted PR source `150315474d358af552c8c7adcc38b69598b6cc33` passed PR CI 48440030108; main CI 48441646864 passed for the tagged runtime. Both passed 845 Node regressions, 20 tooling checks, all 395 browser cases without flaky results and 30 actual LibreOffice 24.2.7.2 exchanges. Pages 48443338631 promoted exact artifact 16351367822 (50,282,334 bytes), archive SHA-256 `1ce5714a43a76723900e43e380e039fd5992d2536e059f1e2f0116cdb2385fdf`. All 56 checked live shell/worker URLs and cache `abc5347afc59b694` match.

All required candidate and publication gates are complete. See [GA_ACCEPTANCE.md](GA_ACCEPTANCE.md) and [release evidence](RELEASE_2026_12_10_GA.md). The table retains its explicit support boundaries; GA does not promise universal file fidelity or every external editor/device capability. Documentation-only closure reuses this runtime without rebuilding or republishing.

## In-scope maintenance — 1.0.1

PR #67 repairs rejected legacy JSON imports that could leak snippets into later saves. This is a supported restore-integrity fix; the GA scope and v1.0.0 acceptance history are unchanged. Accepted PR source `6df1bcc8c8023b291af22b68f58f2308994d3b13` passed CI 48452386755; patch runtime `651519a19c90fbb0c32854d83428c224a4c03e44` passed main CI 48454546106. Both passed 845 Node regressions, 20 tooling checks, all 400 browser cases without flaky results and 30 actual LibreOffice exchanges. Pages 48456043545 promoted exact artifact 16357593036 (50,282,337 bytes), archive SHA-256 `04c89854e04be04d9d1fc2dbf2abadfed479d9fc83bb18a06266e2a8170dedcc`. GitHub verified all 56 live shell/worker URLs and cache `94fa7e2271cf85e3`. See [release record](RELEASE_2026_12_10_LEGACY_BACKUP_FIX.md) and [patch release](https://github.com/iiankehn/slate-forge-web/releases/tag/v1.0.1).

## In-scope maintenance — 20261210-0427.275

PR #68 enforces existing PDF capacity atomically across saves/restores, preserving prior records after rejection. Matrix scope and original GA acceptance history are unchanged. Accepted source `9b6b8b09b99c2cd6340dc79110b49ca6113c46dc` passed PR CI 48470751900; runtime `e4456a9e1645ebfa89355010dac5189e682f5935` passed main CI 48472136346. Both passed 846 Node regressions, 20 tooling checks, all 400 browser cases without flaky results and 30 actual LibreOffice exchanges. Pages 48473480506 promoted exact artifact 16364819326 (50,282,485 bytes), SHA-256 `effc4919a206aad2c05bcf91e59d80db94449e47b67236ba670fddbf8ef71884`; all 56 live shell/worker URLs and cache `0caf6d205c711df2` match. [Release](https://github.com/iiankehn/slate-forge-web/releases/tag/20261210-0427.275).

## In-scope maintenance — 20261210-1038.278

PR #69 preserves the supported workspace/saving baseline when Recently deleted is full. No matrix expansion. [Release and accepted evidence](RELEASE_2026_12_10_DELETION_CAPACITY.md).

## In-scope maintenance — 20261210-1129.282

PR #70 prevents complete PDF exports exceeding their existing restore limit, preserving saved originals and recovered drafts. No matrix/capacity expansion. [Release and accepted evidence](RELEASE_2026_12_10_PDF_BACKUP.md).

## In-scope maintenance — 20261210-2038.285

PR #71 fixes omission of supported document-level numbering styles from Compare. No matrix expansion. [Release and accepted evidence](RELEASE_2026_12_10_NUMBERING_COMPARISON.md).

## In-scope maintenance — 20261210-2248.289

PR #72 aligns Find/library text/metrics/outline with existing deleted-row reading behavior, preserving originals and Reject/undo. No matrix expansion. [Release and accepted evidence](RELEASE_2026_12_10_DELETED_ROW_READING.md).

## In-scope maintenance — 20261211-0151.292

PR #73 aligns Document checks with current review content, preserving originals and Reject/undo. No matrix expansion. [Release and accepted evidence](RELEASE_2026_12_11_REVIEW_CHECKS.md).

## In-scope maintenance — 20261211-0219.295

PR #74 fixes contents captions for reviewed headings, preserving originals and Reject/undo. No matrix expansion. [Release and accepted evidence](RELEASE_2026_12_11_REVIEW_CONTENTS.md).

## Compatibility extension — 20261211-0449.300

The user resumed the documented compatibility backlog beyond the earlier accepted baseline. PR #75 adds bounded nested new-page DOCX geometry via native flat runs, with explicit remaining refusals and unchanged editor/backup hierarchy. [Scope](NESTED_WORD_PAGE_SECTIONS.md) · [Accepted evidence](RELEASE_2026_12_11_NESTED_WORD_PAGES.md).

## Compatibility extension — 20261211-0533.303

PR #76 adds bounded continuous nested DOCX columns after the accepted GA baseline: text-only balanced columns with matching single-column parent page design and continuous restoration. Broader refusals remain explicit. [Scope](CONTINUOUS_NESTED_WORD_COLUMNS.md) · [Accepted evidence](RELEASE_2026_12_11_CONTINUOUS_WORD_COLUMNS.md).

## Compatibility extension — 20261211-1100.306

PR #77 adds nested new-page DOCX header/footer clearing and field visibility after the accepted GA baseline. Parent restoration and physical counting are verified; original hierarchy and broader limits remain explicit. [Scope](NESTED_WORD_FURNITURE.md) · [Evidence](RELEASE_2026_12_11_NESTED_WORD_FURNITURE.md).

## Compatibility extension — 20261211-1150.311

PR #78 adds supported nested new-page DOCX number styles after the accepted GA baseline. Parent/document style restoration and unchanged physical counting are verified; changed continuous styles and nested restarts remain limited. [Scope](NESTED_WORD_NUMBER_STYLES.md) · [Evidence](RELEASE_2026_12_11_NESTED_WORD_NUMBER_STYLES.md).

## Compatibility extension — 20261211-1236.314

PR #79 adds direct nested new-page DOCX restart events and preview after the accepted GA baseline. Parent return continues the child counter, with innermost precedence at shared boundaries. ODT retains top-level restarts; continuous/embedded events remain refused. [Scope](NESTED_WORD_RESTARTS.md) · [Evidence](RELEASE_2026_12_11_NESTED_WORD_RESTARTS.md).

## Compatibility extension — 20261211-1928.318

PR #80 adds direct nested new-page ODT restarts after the accepted GA baseline. Native import consumes events once and preserves continuation; coincident leading boundaries canonicalize onto the outer section. Continuous/interior assignments remain limited. [Scope](NESTED_ODT_RESTARTS.md) · [Evidence](RELEASE_2026_12_11_NESTED_ODT_RESTARTS.md).

## Compatibility extension — 20261211-2012.321

PR #81 adds direct plain unmerged tables with automatic cell widths inside matching-design continuous nested DOCX columns. Parent restoration, current native table shape and measured one-page flow are verified. Other object/table/pagination limits remain explicit. [Scope](CONTINUOUS_NESTED_WORD_TABLES.md) · [Evidence](RELEASE_2026_12_11_CONTINUOUS_WORD_TABLES.md).

## Compatibility extension — 20261211-2055.324

PR #82 adds direct full-column inline PNG/JPEG pictures inside matching-design continuous nested DOCX columns. Native picture retention, continuous boundaries and measured one-page flow are verified. Custom sizing/alignment/shapes, floating/page-positioned or embedded pictures retain their limits. [Scope](CONTINUOUS_NESTED_WORD_PICTURES.md) · [Evidence](RELEASE_2026_12_11_CONTINUOUS_WORD_PICTURES.md).

## Compatibility extension — 20261212-0553.331

[Continuous Word layout](CONTINUOUS_WORD_LAYOUT.md) extends compatible continuous nested DOCX columns with vertical merges, direct keeps and breaks, and plain footnotes. [Published evidence](RELEASE_2026_12_12_CONTINUOUS_WORD_LAYOUT.md).
