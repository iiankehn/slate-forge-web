# Verify once per source, promote the verified artifact

Public web release identifiers use the user-selected UTC `YYYYMMDD-HHMM.<build number>` derived from the accepted main verification run. See [build identity/provenance rules](BUILD_IDENTIFIERS.md). Existing semantic tags remain history; no release-driven npm version increments are required.

## GitHub-owned execution — November 15, 2026

The user moved routine testing/building and release-byte verification to GitHub. The current pipeline revision is documented in [GITHUB_VERIFICATION.md](GITHUB_VERIFICATION.md). One build feeds the planned Node and browser checks. Both runtime lanes run tooling. Full verification adds Office and runs all five complete browser profiles. The stable `verify` aggregator must pass every required stage. The build artifact exists before tests finish and is **not promotable** unless the complete main workflow and `verify` job succeed. Documentation-only runs intentionally produce no runtime artifact.

Pages now records a per-file promotion manifest and performs its own live byte/cache verification after deployment. That proof is retained as `release-evidence`, with source/run/artifact/digest details in the Actions summary. Codex does not repeat those checks locally. The older execution details below are historical where they conflict with this section. Manual promotion and exact-main-artifact provenance remain unchanged.

PR #37 is merged. PR CI 43687642290 and main CI 43688210737 passed the new GitHub-only pipeline: 723 Node regressions, 20 tooling-policy tests, all 250 browser scenarios across five parallel profiles, and four fresh LibreOffice 24.2.7.2 exchange probes. Browser retry-only passes remain failures. Pages 43688736615 promoted main artifact 14151247002 from source `23fe7078146c1295a6702abac5f3d38a38739298`; GitHub verified all 56 live shell/worker URLs and cache `f9ac5bd25803f1ed` on its first publication check. No local test, build, editor or release-byte suite ran for this work. See [RELEASE_2026_11_15_GITHUB_VERIFICATION.md](RELEASE_2026_11_15_GITHUB_VERIFICATION.md).

The old flow ran the full browser suite on the PR, on the merged main commit, and again in the manual Pages workflow. The Pages run rebuilt the same merged source and duplicated main verification. PR and main checks cover different commits; Pages does not need another build or browser suite.

## Current flow

1. Release checks validates the PR before merge.
2. Release checks independently plans the merged main diff using the [lane decision table](GITHUB_VERIFICATION.md#automatic-release-checks). Docs have no build. For UI and full checks the build uploads `static-site` for 14 days before tests consume it. Retry-only browser passes fail the gate.
3. Manually dispatch **Publish GitHub Pages**, supplying that successful **main push** verification run ID. Promotion validates repository/workflow/branch/event, successful run and verification job, lane-specific job evidence, source ancestry on main, artifact provenance/expiry and SHA-256 digest. It extracts the exact artifact with archive/path/size checks and packages it for Pages. There is no npm install, rebuild or browser run in publication.
4. Deploy to the existing public Pages host and verify live files/cache. The separate private Site is preserved.

Use `gh workflow run pages.yml --ref main -f verification_run_id=RUN_ID` only for an intended product release. Confirm the successful main push and intended runtime inputs first. A pipeline-only change requires full verification but no deployment. Never promote a PR or manual diagnosis. An expired artifact requires new verification on main.

Promotion checks the completed gate step for the lane and reconciles the complete GitHub job list. UI requires three successful browser profiles and explicitly skipped Office. Full requires all five and a successful Office exchange. Earlier unsuffixed gates require the full job set. Both need successful plan, build, Node, tooling and verify. Docs, duplicate or missing jobs, unexpected skips, cancellations and failures are refused even if an artifact exists. The policy tests run in tooling. The separate promotion checks workflow is diagnostic only.

## Why not reuse an arbitrary PR artifact?

PR checkout can be a synthetic merge, and main may have changed since that check. Promotion uses a successful main push artifact so the deployed bytes have verified merged-source provenance. Choosing a prior verified main run is explicit and its source must still be reachable from current main.

## Operational limits

GitHub service incidents or an unavailable artifact can block promotion; they do not justify bypassing verification, changing hosts, clearing user storage or creating a duplicate release. Check the existing run before dispatching another. A local artifact-download probe failed in this environment. Runner-side promotion subsequently succeeded; the local failure was not a reason to rebuild or weaken verification.

## Operational proof — 2026-11-04

[PR #18](https://github.com/iiankehn/slate-forge-web/pull/18) merged the workflow and roadmap cleanup at configuration source `572281ba8473fb05c7abead48a62b69250b70c56`. The seven policy tests passed on [the PR](https://github.com/iiankehn/slate-forge-web/actions/runs/41886330716) and [main](https://github.com/iiankehn/slate-forge-web/actions/runs/41886683812). App and build inputs were unchanged, and no required checks were reported for the PR. Automatically triggered full runtime checks 41886330299 and 41886684020 were cancelled for this tooling-only change; they are not recorded as passes.

[Promotion/deployment 41886753392](https://github.com/iiankehn/slate-forge-web/actions/runs/41886753392) succeeded with only checkout, artifact retrieval/verification, Pages packaging and deployment. It selected main verification run `41861651898`, runtime source `ffbec7cfadd668fbfca3a026951e2f622ce15209`, artifact `13340128360` and SHA-256 `e95671825f14f65bc143a3aef52e3478cf4b57093304b6de95b436139c8d6a6e`. That runtime already passed 529 Node tests and 130 browser scenarios without retries; none were repeated by publication. Live verification after promotion checked 45 shell/worker URLs and reconciled cache `bd1c60e2117542ac`. Publication now promotes the exact tested bytes, independently of newer docs/configuration commits.

## Focused manual diagnosis

A manual Release checks run can select `browser_scope=redaction-webkit` to run the six redaction scenarios on desktop/phone WebKit after the standard Node/build/static checks. The default is `all`; PR and main push runs always execute the full five-browser suite. This is a debugging aid, not release evidence for unrelated browser scenarios. Pages rejects every manual verification run as a promotion source, including a successful diagnostic run.
