# Project status and remaining work — December 12, 2026

Current compatibility batch: [multiple Word table group headings](RELEASE_2026_12_12_MULTIPLE_WORD_GROUP_HEADINGS.md), published as 20261212-1142.341.

Earlier batch — [continuous Word layout](CONTINUOUS_WORD_LAYOUT.md), published as [20261212-0553.331](RELEASE_2026_12_12_CONTINUOUS_WORD_LAYOUT.md). Earlier delivered batches and remaining compatibility limits are listed below.

The user resumed substantive compatibility development on December 11. The GA matrix remains an accepted baseline; broader documented development is active again. Capacity expansion remains deferred.

On December 10, 2026 the user confirmed: “Let’s stick to the support matrix for now and only that.” The matrix is the agreed GA scope. Work beyond it is excluded unless the user explicitly changes that scope; maintain reproducible defects within the supported workflows.

**GA 1.0.0 is accepted and published on December 10, 2026**, ahead of the January 1, 2027 hard deadline. All three finite readiness tasks are closed; see [acceptance](GA_ACCEPTANCE.md), [supported workflows](GA_SUPPORT_MATRIX.md) and [readiness register](GA_READINESS.md). The known compatibility families below remain explicit limitations or future extensions, not unfinished GA requirements. No universal parity or physical-device certification is claimed.

| Area | Current status | Remaining work / estimate |
| --- | --- | --- |
| Matrix reconciliation — December 11 | Complete: all 14 baseline areas accepted | No open matrix implementation task. Open-ended audits are stopped; new coding requires a concrete failure against an explicit matrix requirement. [Checklist](GA_SUPPORT_MATRIX.md#december-11-reconciliation). |
| GA release | Complete; published December 10, 2026 | All finite readiness tasks are closed. v1.0.0 identifies the already verified and published runtime. See [final acceptance](GA_ACCEPTANCE.md). |
| GA support claims and matrix (GA-01) | Closed through PR #66 | Accurate canvas/review guidance, source-data disclosure and visible supported-workflow matrix are published. See [readiness register](GA_READINESS.md). |
| Restore maintenance 1.0.1 | Published through PR #67 | Rejected legacy JSON imports leave snippets/templates/documents unchanged through later autosave/reload; valid subsequent merges remain covered. See [release evidence](RELEASE_2026_12_10_LEGACY_BACKUP_FIX.md). |
| PDF capacity maintenance | Published as 20261210-0427.275 | Atomic 40 MB enforcement for concurrent restores and saves, with replacement accounting and previous-record preservation. [Evidence](RELEASE_2026_12_10_PDF_CAPACITY_FIX.md). |
| Deletion capacity maintenance | Published as 20261210-1038.278 | Deletion refuses before mutation at the existing Recently deleted limit; saving, reload and complete backup remain usable. [Evidence](RELEASE_2026_12_10_DELETION_CAPACITY.md). |
| Workspace capacity review | Deferred by the user | Keep the existing 200 active/200 deleted document limits. Revisit only when explicitly requested; this is not an open GA blocker. |
| PDF backup integrity | Published as 20261210-1129.282 | Complete ZIP/encrypted backups refuse unrestorable aggregates without dropping originals or recovered drafts. [Evidence](RELEASE_2026_12_10_PDF_BACKUP.md). |
| Numbering comparison maintenance | Published as 20261210-2038.285 | Compare reports document-level page-number style changes while equivalent defaults remain equal. [Evidence](RELEASE_2026_12_10_NUMBERING_COMPARISON.md). |
| Deleted-row reading maintenance | Published as 20261210-2248.289 | Pending row deletions are excluded from current-text search/metrics/outline; originals and Reject/undo remain intact. [Evidence](RELEASE_2026_12_10_DELETED_ROW_READING.md). |
| Document checks maintenance | Published as 20261211-0151.292 | Retained deletions no longer produce Document checks suggestions; current ranges and Reject/undo remain intact. [Evidence](RELEASE_2026_12_11_REVIEW_CHECKS.md). |
| Contents review maintenance | Published as 20261211-0219.295 | Contents captions use current heading wording; originals and review decisions remain intact. [Evidence](RELEASE_2026_12_11_REVIEW_CONTENTS.md). |
| Nested Word page sections | Published as 20261211-0449.300 | Parent geometry/columns/furniture restoration, native flat reopening, original preservation and strict actual Writer exchange. [Evidence](RELEASE_2026_12_11_NESTED_WORD_PAGES.md). |
| Continuous nested Word columns | Published as 20261211-0533.303 | Matching-design single-column parent, text-only balanced child, continuous parent restoration and preserved originals. [Evidence](RELEASE_2026_12_11_CONTINUOUS_WORD_COLUMNS.md). |
| Nested Word furniture | Published as 20261211-1100.306 | Independent text clearing, field visibility, parent restoration and unchanged physical counting. [Evidence](RELEASE_2026_12_11_NESTED_WORD_FURNITURE.md). |
| Nested Word number styles | Published as 20261211-1150.311 | Decimal/Roman/repeated-letter scopes, parent restoration and continuous physical counting. [Evidence](RELEASE_2026_12_11_NESTED_WORD_NUMBER_STYLES.md). |
| Nested Word restarts | Published as 20261211-1236.314 | Direct new-page events, continued parent counter and physical preview numbering. Nested ODT support is delivered separately through PR #80. [Evidence](RELEASE_2026_12_11_NESTED_WORD_RESTARTS.md). |
| Nested ODT restarts | Published as 20261211-1928.318 | Direct new-page boundaries, one-time import and parent continuation; shared leading events canonicalize once. [Evidence](RELEASE_2026_12_11_NESTED_ODT_RESTARTS.md). |
| Continuous nested Word tables | Published as 20261211-2012.321 | Direct unmerged automatic-width tables, continuous parent restoration and unchanged originals. [Evidence](RELEASE_2026_12_11_CONTINUOUS_WORD_TABLES.md). |
| Continuous nested Word pictures | Published as 20261211-2055.324 | Direct full-column inline PNG/JPEG pictures, continuous parent restoration and unchanged originals. [Evidence](RELEASE_2026_12_11_CONTINUOUS_WORD_PICTURES.md). |
| Requested alignment and actual font-size controls | Published through PR #55 | Four alignment buttons, selected states, inherited/fractional/mixed sizes and selection preservation are live. See [release evidence](RELEASE_2026_12_06_ALIGNMENT_SIZE.md). No implementation remains for this toolbar batch. |
| Requested language, ribbon icons, backstage, native spelling menus, automatic saving and saved templates | Published; scoped audit closed | No additional blocking gap established in the [source/evidence review](UI_ACCEPTANCE_REVIEW.md). New reproducible defects are maintenance work; platform clipboard/dictionary/printer behavior is not universally certified. |
| Font-family state audit | Published through PR #56 | Inherited body/headings, mixed selections, explicit reset and pending typing families are covered. See [release evidence](RELEASE_2026_12_06_FONT_FAMILY.md). |
| Text-color state audit | Published through PR #57 | Inherited/explicit/mixed colors and automatic reset without clearing other formatting are covered. See [release evidence](RELEASE_2026_12_06_TEXT_COLOR.md). |
| Word count/goal audit | Published through PR #58 | Enter, inline validation, cancellation, automatic persistence and stale-document protection are covered; the existing Command search help entry is retained. See [release evidence](RELEASE_2026_12_06_WORD_GOAL.md). |
| Design/outline panel audit | Published through PR #59 | Escape/button dismissal returns writing focus, preserves selection and discards unapplied fields; dialogs retain Escape priority. See [release evidence](RELEASE_2026_12_07_PANEL_DISMISSAL.md). |
| Page/paragraph Apply audit | Published through PR #60 | Opening paragraph targets, stale-context rejection, successive Apply/Clear, page conflict detection and inert replaced callbacks are covered. See [release evidence](RELEASE_2026_12_08_PANEL_APPLY_GUARDS.md). |
| Outline keyboard audit | Published through PR #61 | Search focus, arrows/Home/End/Enter, native writing caret, empty results and inert detached rows are covered. See [release evidence](RELEASE_2026_12_09_OUTLINE_KEYBOARD.md). |
| Go to page audit | Published through PR #62 | Inline numeric validation, Enter, cancellation, live reflow range and inert stale forms are covered. See [release evidence](RELEASE_2026_12_09_PAGE_ENTRY.md). |
| App icon redesign | Cancelled by the user on December 6 | Keep the existing icon. No redesign or replacement asset work remains in scope. |
| UI scope closeout | Scoped audit closed | The original UI requests are implemented. The rolling 2–4 day estimate is withdrawn because no concrete remaining UI task was established. This is not a claim that no bugs exist; see the [review and limits](UI_ACCEPTANCE_REVIEW.md). |
| One-inch uniform margins | Published through PR #63 | 25.4 mm is retained through native import/model/UI/export, saving and measured preview. Independent ODT/Word controls pass strict render/schema/geometry checks. See [release evidence](RELEASE_2026_12_09_ONE_INCH_MARGINS.md). |
| US Legal paper | Published through PR #64 | Legal dimensions survive shared geometry, native exchange, print, media and saved controls, with independent strict Office evidence. See [release evidence](RELEASE_2026_12_09_LEGAL_PAPER.md). |
| Bounded custom uniform margins | Published through PR #65 | 5–50 mm values retain native-unit precision, saving, inheritance and validated controls. Asymmetric/out-of-range margins remain limited. See [release evidence](RELEASE_2026_12_09_CUSTOM_MARGINS.md). |
| Broader Word/ODT extensions | Active by December 11 user instruction | Nested page-boundary Word geometry is delivered; continue through documented compatibility families with independent controls and actual Office evidence. |
| Universal Word/ODT fidelity | Not an acceptance claim | No defensible completion date: arbitrary foreign files, unsupported paint/layout/history and external editor behavior make this an ongoing compatibility effort. |

The earlier section-numbering work is published: section furniture/visibility, mixed supported paper geometry, top-level page-number restarts and Roman/repeated-letter labels. Automatic saving, template management, backup compatibility and native spelling menus are also delivered; they are not new pending features. Windows recovery is excluded from the task list. There is no new database migration, cloud service or account system planned.

The [compatibility inventory](COMPATIBILITY_INVENTORY.md) is authoritative for individual supported/refused cases. The out-of-matrix compatibility inventory contains eight practical groups; these are not scheduled GA or maintenance requirements:

1. Group opacity/compositing, gradients, shadows and other effects.
2. Mirrored/skewed ODF text and mixed rich-text canvas boxes.
3. Nonrigid transforms of text/shapes/strokes/groups, including foreign style inheritance.
4. Sheared/scaled bordered contours, custom curves/arrowheads and minimum-frame edge cases.
5. Additional image formats/effects, animation/color adjustment and subminimum frames.
6. Native nested/object/list-item/cell/row review history, unanchored changes and constrained paragraph joins. Retained Slate Forge review already preserves broader history; that is distinct from native exchange with other editors.
7. Broader section flow, nested Word overrides, sequential DOCX export, custom paper/asymmetric or out-of-range margins and complex/first/even-page furniture.
8. Additional numbering dialects and nested/continuous restart/style cases beyond the delivered bounded numbering support.

These are families, not eight small tickets. Any future explicitly requested extension would need representation design, independent input controls, import/export regression coverage and actual external-editor render/history evidence. A failed representation must remain documented; strict comparisons should not be relaxed to obtain a pass. The GA finish line has been met: a stable local-first editor with an explicitly accepted support matrix, followed by maintenance within that matrix. The latest published runtime and evidence remain in [DEV_HANDOFF.md](DEV_HANDOFF.md).
