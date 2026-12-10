# Finite GA readiness register — December 10, 2026

Hard deadline: **January 1, 2027**. Working target: **December 28 or earlier**. This initial triage is complete; it does not declare GA. The [support matrix](GA_SUPPORT_MATRIX.md) and [delivery plan](GA_PLAN.md) define the bounded finish line.

Source review and the latest accepted PR/main evidence establish **no unresolved critical functional defect in the supported baseline at this checkpoint**. That is not a claim that all bugs are absent. The remaining items below are concrete release-readiness tasks, not invented product failures. Do not reopen every native-format limitation as a GA blocker.

| ID | Remaining task | Evidence / reachable issue | Completion criterion | State |
| --- | --- | --- | --- | --- |
| GA-01 | Align user-facing help and support claims; record the finite support matrix | Published `dist/help.html` describes ODT canvases as preview-only and broadly requires structural decisions before export. The Review dialog repeats the obsolete structural/formatting limitation, although bounded native review and retained modes are delivered. | Correct guidance for canvas modes, native/retained review, source-data disclosure and supported workflows; required checks and verified publication. | Closed through PR #66 and verified candidate publication. |
| GA-02 | Final candidate identity and release messaging | `package.json` already says 1.0.0; public help/welcome/Getting started still identify a beta. A package number alone is not GA acceptance. | Consistent final release identity and truthful stable/limited-feature messaging, with a reviewed candidate/support matrix. Preserve hosting, icons, storage and compatibility identifiers. | Candidate identity/messaging verified and published through PR #66; final GA release tag/declaration pending scope clarification. |
| GA-03 | Final acceptance and exact-artifact GA publication | Current runtime has passing release evidence, but no final GA acceptance report exists. | Record the candidate commit, supported scope, any blocker dispositions, successful required PR/main checks, exact Pages artifact and live reconciliation. No unresolved data-loss/silent-corruption or supported everyday-workflow blocker. | Technical acceptance/publication passed; final GA declaration pending clarification of mandatory scope. |

## What is not an unresolved blocker

- The requested language/ribbon/backstage/spelling/autosave/template/alignment/font-size scope is delivered and its scoped audit is closed. Reopen only with a reachable failure.
- The initial custom-margin conversion expectation was corrected from retained XML and arithmetic. Accepted PR/main checks passed afterward; no failed artifact was promoted. Earlier historical retry/failure records remain evidence, not proof of a current unresolved defect.
- The native-format inventory still lists unsupported paint/compositing, foreign transforms/text, review dialects and complex page furniture/layout. Their explicit refusals/fallbacks and preserved originals are part of the bounded matrix. They are not silently marked implemented or removed from the product.
- Universal Office parity, arbitrary PDF reflow/XFA, OS installation/clipboard/printing support, physical-device certification, icon redesign and Windows recovery are not new GA requirements.

## Additions and critical path

GA-01 and GA-02 are combined in one coherent candidate; GA-03 follows after acceptance and verified publication. Target dates are not waiting periods. Reuse unchanged evidence while preserving required gates. New blocker entries require a reachable trigger, expected/observed behavior, affected source/version and reproducible or deterministic source evidence, with a clear acceptance criterion. Prioritize data safety and failures of supported everyday workflows. Report any concrete scope/deadline conflict promptly; do not bury it under optional compatibility work.

This triage used current source, existing test scenarios and retained published CI evidence. It did not execute a local suite, browser, build or Office conversion. Routine verification remains GitHub-owned. No background watcher is running.

## Verified candidate and remaining clarification

Accepted PR source `150315474d358af552c8c7adcc38b69598b6cc33` passed CI 48440030108; candidate runtime `2726fd5abc4e084a0d7d99f4ad40fb9818a82071` passed main CI 48441646864. Both passed 845 Node regressions, 20 tooling checks, all 395 browser cases without flaky results and 30 actual LibreOffice exchanges. Pages 48443338631 promoted exact artifact 16351367822 (50,282,334 bytes), archive SHA-256 `1ce5714a43a76723900e43e380e039fd5992d2536e059f1e2f0116cdb2385fdf`. GitHub verified all 56 live shell/worker URLs and cache `abc5347afc59b694`.

The candidate is technically verified and published. The final GA declaration is pending clarification of whether the documented matrix is the required GA scope or particular remaining Word/ODT/PDF cases are mandatory. The question does not seek routine publication permission and does not invent a new functional defect. No answer has been recorded yet. Reuse unchanged candidate evidence after the scope decision; change/reverify source only if newly required work or a reproducible defect warrants it.
