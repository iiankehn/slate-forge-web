# Requested UI scope review — December 9, 2026

The user asked that development address actual gaps rather than invent work. This review checks the original interface requests against current source and already-published evidence. It does not introduce a runtime change or report a fresh browser/manual-device test run.

## Original requests and evidence

| Request | Current implementation | Evidence / boundary |
| --- | --- | --- |
| Plain English, remove slogans | Direct workspace/onboarding/template copy and Start typing placeholder | `src/workspace-home.mjs`, `dist/index.html`, PR #46. The reported slogans are absent from these current sources. Editorial preference alone is not a newly reproduced functional bug. |
| Symbol without top-left wordmark | Header/File use the existing icon without visible Slate Forge text | `dist/index.html`, `src/workspace-home.mjs`, PR #46. The icon redesign was cancelled; accessible app names remain appropriate. |
| Ribbon icons and working actions | SVGs and readable labels, selection-preserving dispatch, capability state | `src/app-menus.mjs`, `src/command-labels.mjs`, `test/app-menus.test.mjs`, browser ribbon/dialog/view scenarios, PRs #46/#50/#51. Static review found all 48 unique ribbon routes accounted for: 16 explicit dispatcher actions, five clipboard routes, 27 fallback target/child routes with existing IDs. This establishes routing references, not execution of every command on every platform. |
| Cleaner backstage and merged duplicates | Distinct Home/Documents/Templates, one Export and print destination, separate Backups/storage/removal | `src/workspace-home.mjs`, workspace-home unit tests and browser output/backups scenarios, PRs #47–#49. Command-search aliases and different export formats are not automatically redundant UI. |
| Native spell checking | Writing context-menu hook does not intercept browser menus; document language/spellcheck applied | `src/writing-context-menu.mjs`, `app.mjs` layout, `test/writing-clipboard.test.mjs`, PR #46. Browser dictionaries and actual native suggestion lists depend on the user's browser; no missing in-app dictionary feature is inferred. |
| Automatic workspace saving | Edits schedule device/recovery writes and tab-cache saves; visible pending/failure state | `app.mjs` update/save, device storage/writer tests, browser reload/template and storage-unavailable cases, PRs #46/#49. Backups are independent transfer/recovery files, not a required manual save step. No origin migration or storage clearing is proposed. |
| Create/save templates | Save current content/layout, reusable independent documents, rename/delete, automatic persistence | `src/saved-templates.mjs`, saved-template/workspace-home unit tests and browser save/reload/reuse/original-preservation scenario, PRs #46/#47/#52. |
| Alignment buttons and actual font size | Four pressed-state alignment buttons; inherited, fractional, mixed and pending text sizes | `dist/index.html`, `src/formatting-state.mjs`, formatting-state tests and browser alignment/size workflow, PR #55. Related font/color state fixes are published through PRs #56/#57. |

## Findings and scope decision

No additional blocking defect in this requested UI scope was established by this review. The scoped audit is closed. The previous rolling estimate of another 2–4 UI working days is withdrawn because it did not identify remaining concrete tasks. This does not assert the absence of all bugs or certify every physical device, native spell checker, clipboard, printer or assistive technology.

Recent Outline keyboard controls, form consistency and stale-callback protections are published refinements. Their implementation/test evidence stands; hypothetical invocation of detached controls is not evidence of an outstanding normal-user workflow failure. Do not create further batches merely by repeating this pattern on another dialog.

A new bug fix should name a reachable trigger, expected and observed behavior, affected source/version and reproducing evidence. If source proves a deterministic defect, explain the reachable path; if behavior depends on browser/editor layout, use GitHub-owned reproduction and retain the result. An untested hypothesis remains a hypothesis. Missing automated coverage by itself is not a product defect.

Real remaining native-format limits are documented in [COMPATIBILITY_INVENTORY.md](COMPATIBILITY_INVENTORY.md), including explicit refusal paths and retained failed Writer representations. They are compatibility extensions, not unfinished toolbar/template/autosave work. Continue from a concrete unsupported document or accepted bounded case; preserve independent raw controls and actual external-editor comparisons. Do not infer universal fidelity or silently relax a comparison. [PROJECT_STATUS.md](PROJECT_STATUS.md) retains those scope/estimate limits. Windows recovery and icon redesign remain excluded.

## Verification reused

Published runtime `00305e0f8f79dce238fcbe4dfac8141812ba2c7c` passed main CI [48265705164](https://github.com/iiankehn/slate-forge-web/actions/runs/48265705164): 830 Node regressions, 20 tooling checks, all 380 browser cases across five profiles without flaky results, and 22 actual LibreOffice exchanges. Pages [48267320350](https://github.com/iiankehn/slate-forge-web/actions/runs/48267320350) promoted artifact 16264794561 and verified 56 live shell/worker URLs and cache `e08c914ac4db52f8`. See [release evidence](RELEASE_2026_12_09_PAGE_ENTRY.md).

This review used source inspection, a read-only route-reference inventory and existing CI evidence. No local test/build/browser/Office suite ran. Documentation-only verification is required for this update; no app rebuild or Pages promotion is warranted.
