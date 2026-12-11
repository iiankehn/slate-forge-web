> Current Roman and Word-compatible repeated-letter support is recorded in [PAGE_NUMBER_STYLES.md](PAGE_NUMBER_STYLES.md). The earlier release bounds below describe the original visibility/restart extension.

# Section page-number restarts

Status: published through PR #43 and the PR #44 readiness repair, runtime `cc64a5bd9c2a805631fc55aa570e11cc66e1c903`. [Release evidence](RELEASE_2026_11_17_SECTION_RESTARTS.md) records successful PR/main checks, Pages 44016060269, exact artifact 14297719448 and live verification.

A section may set optional integer `pageStart` from 1 to 9999. Blank continues counting; a restart is an event at the start of a top-level section on a new page. It is not inherited furniture. Hidden pages advance the same counter: an opening 1, hidden restart at 7 and visible continuation produce 1 / hidden / 8. Physical preview labels remain Page 1 / Page 2 / Page 3. A first section can start at 7 without adding a blank opening page. Counting continues after section scope ends.

The insert panel forces a new page when a start is entered and rejects invalid numeric input. Continuous editing retains the section attribute. Native ODT emits `style:page-number` on the first bound paragraph/table; Word emits `w:pgNumType/@w:start`. Native imports use current values, including the first Word section. Raw direct-body ODT paragraph/heading/table runs can carry a bounded decimal restart at a master assignment or explicit page break. Consumed native breaks do not become duplicate page-break nodes. Restart-only changes must create a section even when page geometry stays unchanged.

Nested or continuous restart models refuse native export and measured preview. Unsupported native values, numbering styles, nested raw assignments, complex furniture/history and unsupported geometry retain explicit warned fallbacks. Sequential DOCX remains refused. Older builds can ignore this optional attribute; no database, backup envelope, session key, origin or hosting identity changes are introduced. Originals, retained review and backups remain intact.

Authored verification includes strict input/HTML handling, repeated ODT and Word native round trips, first-section behavior, nested/continuous refusals, backup/sharing preservation, physical preview labels, hidden counting and an empty pending preview page. The browser scenario downloads both native formats and saves/reloads them. Independent raw XML Office controls set a hidden middle-page restart at 7; ODT raw/normalized/resaved rendering must match strictly, and Word generated/resaved rendering must match strictly. Both require footer values 1 / hidden / 8 and current native restart values. These acceptance requirements passed in the repaired diagnostic run below; they do not establish Microsoft Word or physical-device certification.

## Branch verification evidence

Initial diagnostic [44008189399](https://github.com/iiankehn/slate-forge-web/actions/runs/44008189399), source `2355b69846afe4971ec26efd0841e85baaee0a9e`, passed build, tooling, all 280 browser cases and fourteen actual LibreOffice 24.2.7.2 exchanges. Node passed 771 of 774 cases and failed three: an accidentally broadened ordinary-run limit, a sharing assertion that selected the materialized document header, and a raw test fixture that removed the only reference to its landscape master. The run remains a recorded failure. The ordinary-run behavior and both fixture/assertion errors were repaired without weakening acceptance requirements.

The repaired runtime source is `863eac999094b32b80874475459fd60f2de16bba`, diagnostic [44008946678](https://github.com/iiankehn/slate-forge-web/actions/runs/44008946678). It also includes table-leading and leading-child restart consumption coverage, chapter/field-offset fallbacks and the document-level UI guard. Diagnostic runs cannot be promoted to Pages. At that diagnostic checkpoint no PR/main acceptance or publication was claimed.

Final diagnostic **44008946678 passed** on the repaired runtime source: 777 Node regressions (zero failed/skipped/cancelled), 20 tooling-policy checks, all 280 browser cases across five profiles with no flaky results, and fourteen fresh actual LibreOffice 24.2.7.2 exchanges. The hidden restart controls passed native starts, 1/hidden/8 footer extraction, ODF 1.3 validation and strict declared render equality. Build and the stable `verify` gate passed. No local test/build/browser/Office suite ran. This documentation-only follow-up changes no runtime inputs; no extra runtime suite was dispatched. At that diagnostic checkpoint the original recovery commit remained an ancestor and no PR, merge, Pages promotion, Site deployment or background watcher had been created.

## Published state

Pages [44016060269](https://github.com/iiankehn/slate-forge-web/actions/runs/44016060269) published exact main artifact `14297719448` (50,271,449 bytes), archive SHA-256 `fc16b52166aaa9ded7a8ef8d2ca041dde7b48b82fae8e4aed72ff757dd0dfaf4`, from runtime `cc64a5bd9c2a805631fc55aa570e11cc66e1c903` without rebuilding or rerunning browsers. GitHub verified all 56 live shell/worker URLs and reconciled worker cache `bef14a8c919d6728` on the first publication check. The release is live at https://slate-web.iiankehn.com/ . The separate private Site and public origin are unchanged.

PR/main acceptance and the retained WebKit readiness failure/repair are recorded in [the release note](RELEASE_2026_11_17_SECTION_RESTARTS.md). The prior hold was lifted by the user before publication. No local suite or background watcher was used.

The later [nested Word restart extension](NESTED_WORD_RESTARTS.md) supports direct new-page child events and continued parent numbering in Word/preview. ODT retains top-level restarts only; continuous/embedded events remain refused.

The later [nested ODT restart extension](NESTED_ODT_RESTARTS.md) supports direct new-page section boundaries, one-time native import and shared-boundary canonicalization. Continuous/interior assignments retain their limits.
