# GitHub-owned verification

Public web release identifiers use the user-selected UTC `YYYYMMDD-HHMM.<build number>` derived from the accepted main verification run. See [build identity/provenance rules](BUILD_IDENTIFIERS.md). Existing semantic tags remain history; no release-driven npm version increments are required.

The November 15 user instruction moves repeatable testing and build execution out of Codex. Codex develops code, writes tests/probes, reviews source and diagnoses failures. GitHub Actions runs the checks and retains their evidence. This supersedes older local-validation instructions in the repository and skill defaults. Local test/build/editor execution requires a specific user request for diagnosis.

## Automatic release checks

GitHub plans from the PR base to the checked-out merge or the push's previous SHA to the merged main commit. Both run source whitespace checks. No label, branch name or user input selects a faster release path.

| Lane | Complete diff required | Jobs after planning | Eligible main artifact |
| --- | --- | --- | --- |
| docs | Only additions or edits to regular allowlisted root Markdown, Markdown under docs outside fixtures, or supported docs/ui images | verify confirms every runtime job skipped | None |
| ui | Only dist/app.css, with every changed line passing the narrow rules below | Production build and static packaging check, all tooling policy tests, scoped Node and three browser profiles, verify. Office must skip | Yes |
| full | Everything else, including pipeline changes | Same build and tooling, full Node, all five browser profiles, Office exchange, verify | Yes on main push only |

The UI comparison reads both Git blobs. It permits only existing, single-line interface rules in `UI_SELECTORS` in [ci_plan.py](../scripts/ci_plan.py) for the ribbon, setup, Settings and Backstage. Selector, declaration order, property names, number of values and every other byte must stay fixed. Only bounded pixel lengths for listed gaps, padding, margins, radii and font sizes may change. This deliberately misses some safe changes. Keep selectors exclusive to app chrome and review this list if styling ownership changes.

Any added or removed rule, other selector, shared styling, print or document layout change takes full verification. So do mixed UI and docs, JavaScript, editor/model, storage/recovery, security, import/export, dependencies, build tools, tests, fixtures, unknown paths, deletions, renames, mode changes, empty diffs and absent or unrelated baselines. Planner errors block verification. Manual runs are diagnostic only, including the WebKit redaction subset.

Both runtime lanes build once and retain the exact static-site artifact for 14 days. Node and browsers download that build. The UI lane checks app syntax and nine Node files covering menus, startup, appearance, workspace, templates and keyboard navigation. Each of desktop Chromium, phone Chromium and phone WebKit must pass ten release scenarios covering editing, saved reload and HTML exchange, File placement, first visit and replay, safe areas, keyboard commands, automated accessibility, Settings, modes, Home and library focus. Missing cases, skips and retry-only passes fail the smoke count. Full runs retain desktop Firefox and desktop WebKit and the entire suite on every profile. Browser reports and traces stay profile-specific and matrix fail-fast stays off.

Tooling runs every Python policy test. Full verification also invokes the reusable Office workflow with all probes and isolated LibreOffice profiles. See the probe requirements below. The stable `verify` job runs even after failures and requires successful planning plus the exact success/skip pattern above. Missing, cancelled, failed or unexpectedly skipped jobs block the gate.

Updated PRs cancel their obsolete checks. Main push checks remain separate because they validate the merged commit. Diagnostic manual runs remain ineligible for Pages promotion. Parallel runners reduce sequential browser wait time; they do not guarantee a particular duration or amount of hosted-runner usage.

## Routing evidence — 2026-12-13

[Draft control #103](https://github.com/iiankehn/slate-forge-web/pull/103) changed only the ribbon controls gap from 6px to 8px against the pipeline branch. It was closed without merging. [GitHub run 49076430100](https://github.com/iiankehn/slate-forge-web/actions/runs/49076430100) selected UI, passed build, static checks, 56 Node tests, 22 policy tests and 30 browser cases, skipped Office and passed verify. The PR event independently disqualifies that temporary artifact from publication.

| Run | Elapsed including queue | Sum of successful job durations | Result |
| --- | ---: | ---: | --- |
| [UI control](https://github.com/iiankehn/slate-forge-web/actions/runs/49076430100) | 3m00s | 7m36s | 56 Node, 22 policy, 30 browser |
| [Pipeline PR #104](https://github.com/iiankehn/slate-forge-web/actions/runs/49076724801) | 16m07s | 62m48s | 906 Node, 22 policy, 615 browser, full Office |
| [Merged pipeline on main](https://github.com/iiankehn/slate-forge-web/actions/runs/49078118521) | 13m53s | 60m42s | Same full coverage |
| [Documentation on main after #105](https://github.com/iiankehn/slate-forge-web/actions/runs/49078382125) | 11m04s | 14s | Waited behind full main, then plan and verify only, zero artifacts |

GitHub timestamps show 55m12s less summed job time for the UI control than the full PR. These are single observations across different diffs, not billing or guaranteed savings. Main checks remain serialized. [Merge 0d02d84](https://github.com/iiankehn/slate-forge-web/commit/0d02d84abf26722a6f9debf995b05b0c829349a9) changed verification only. Promotion was policy-tested without dispatching Pages or replacing the published editor.

## Office probe development

Add a case to `test/fixtures/office-probes/manifest.json` and extend the committed checker when a new feature needs different geometry/content assertions. Author new fixture generators as committed workflow steps and execute them in Actions before promoting accepted outputs into the regression corpus. The manifest explicitly declares input, expected pages/sections/text and render policy. The reusable workflow can also be dispatched for one accepted case. Keep failed representations as evidence and name their limits; do not silently relax a render policy to turn a failure green.

Cases may declare `normalized_format: docx` with `normalize: true`. The current DOCX generator projects its ODT seed into explicitly balanced columns. That case compares freshly generated DOCX against its actual DOCX resave, with the generated document as the explicit render reference; its ODT seed is not a cross-format pixel control. ODT cases retain their original/normalized/resaved comparison. The report records exchange format and render reference. Retain failed representations separately instead of relaxing accepted render assertions.

The bounded `source_transform: furniture`, `source_transform: geometry` and `source_transform: numbering` options author raw master-page controls in Actions from the committed seed without using the importer/exporter under test. Each retains `reference-input.odt`, validates its XML and records the transformed render reference. The numbering control removes only the middle native footer field and requires 1/hidden/3 extracted footer values alongside current native section visibility. The committed geometry generator changes the seed master to Letter landscape with 15 mm margins; native import checks require the declared section sizes/margins alongside orientations. `page-texts.json` retains extracted per-page text and word positions for failure diagnosis; inspect that report instead of rerunning a local PDF probe.

No local editor conversion or PDF comparison is required. `office-results` contains the source/resaved PDFs, actual resave, editor version and JSON report. Failure leaves the job red and retains available evidence. Existing fixture regression cases continue to run in the Node suite.

## Publication and release evidence

Pages remains a deliberate manual promotion of a successful main CI run. Repository, workflow, event, branch, completed `verify` job, source ancestry, unique immutable artifact, digest and extraction bounds are checked before deployment. A per-file SHA-256 manifest records exactly what was promoted.

After deployment, `verify-live` retrieves that artifact by its exact ID and validates every extracted file against the promotion manifest. It reconciles the worker's complete cache digest and byte-compares the public shell/worker URLs with the candidate. Brief publication propagation retries are recorded separately from test retries. A live mismatch fails the publication workflow. The existing public origin and private Site identity remain unchanged.

`release-evidence` retains the manifest and `live-verification.json` for 30 days. The Actions summary names the source SHA, CI run, artifact ID, archive digest, live URL count and worker digest. Codex reads this evidence to update the handoff, without downloading/revalidating the full site locally.

## Working rhythm

Develop and review a coherent batch, push it, and let Actions execute. Read summaries at integration points. When a check fails, retrieve the relevant log/profile report, make a source-backed repair and push a new revision. Avoid repeated full-log downloads, routine local reruns and continual status polling. Do not leave a watcher running after ending a turn.

PR #37 is merged. PR CI 43687642290 and main CI 43688210737 passed the new GitHub-only pipeline: 723 Node regressions, 20 tooling-policy tests, all 250 browser scenarios across five parallel profiles, and four fresh LibreOffice 24.2.7.2 exchange probes. Browser retry-only passes remain failures. Pages 43688736615 promoted main artifact 14151247002 from source `23fe7078146c1295a6702abac5f3d38a38739298`; GitHub verified all 56 live shell/worker URLs and cache `f9ac5bd25803f1ed` on its first publication check. No local test, build, editor or release-byte suite ran for this work. See [RELEASE_2026_11_15_GITHUB_VERIFICATION.md](RELEASE_2026_11_15_GITHUB_VERIFICATION.md). Product and storage/build inputs are unchanged from PR #36. The documentation-only path passed in CI 43688949267: plan and verify succeeded, runtime jobs explicitly skipped and no runtime artifact was created.

The accepted `source_transform: restart` control independently sets the hidden middle boundary's native start to 7. New ODT/Word restart probes require footer values 1/hidden/8, exact native `pageStart` expectations and unchanged strict render comparisons. PR #43 and the PR #44 readiness repair passed final main CI 44014921358. Pages 44016060269 promoted its exact artifact and verified live bytes/cache; see [RELEASE_2026_11_17_SECTION_RESTARTS.md](RELEASE_2026_11_17_SECTION_RESTARTS.md).

The accepted `roman-style`, `roman-upper-style`, `letter-style` and `letter-upper-style` source transforms use an independent XML generator. Roman controls restart at 49 and require xlix/XLIX then decimal 50. Word-compatible repeat-letter controls explicitly set ODF letter synchronization, restart at 28 and require bb/BB then decimal 29. Native style/start assertions and all strict render checks remain enforced. PR #45 passed main CI 47413318993; Pages 47415193408 verified the exact artifact live. See [RELEASE_2026_12_04_PAGE_NUMBER_STYLES.md](RELEASE_2026_12_04_PAGE_NUMBER_STYLES.md).
