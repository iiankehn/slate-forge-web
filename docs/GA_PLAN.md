# GA delivery plan — December 10, 2026

**Completed early:** GA 1.0.0 was accepted and published on December 10, 2026, before the January 1, 2027 hard deadline. See [final acceptance](GA_ACCEPTANCE.md) and [readiness closure](GA_READINESS.md). The original targets below are retained as planning history.

**Hard deadline: January 1, 2027. Target: December 28, 2026, or earlier if the acceptance evidence is complete.** The user set the deadline on December 10 and requested faster completion. The earlier target and checkpoints below are working planning targets, not additional user requirements or a promise of unattended background work.

The deadline changes the development cadence: close release blockers and finish a supported product, rather than continue small compatibility extensions indefinitely. Group related changes into coherent PRs and reuse existing evidence. Keep required PR/main checks, actual Office probes and exact-artifact live verification; do not save time by weakening assertions, accepting flaky results or bypassing gates.

## GA finish line

A stable local-first editor with the requested interface, dependable saving/recovery and a clearly bounded compatibility matrix. Original UI requests are implemented; do not reopen them without a reproducible failure. Universal Word/ODT fidelity is not the acceptance claim. The existing compatibility inventory contains known limitations, not an automatically expanding list of GA blockers.

Before declaring GA, record a finite blocker list and acceptance report covering:

- Ordinary writing, selection, formatting, document management and reusable templates.
- Autosave and reload, clear failure reporting, backups/restoration and retained originals; no data-loss or silent-corruption blocker.
- Common HTML/DOCX/ODT/PDF flows within the declared support matrix, with explicit fallback/refusal for unsupported cases. Do not describe retained Slate Forge data as native external-editor fidelity.
- Existing desktop/phone browser coverage, preserved mobile safe areas and truthful installation/offline/spelling/clipboard/printing guidance. Unsupported OS/browser capabilities are not automatically missing app features; actual failures in promised workflows are blockers.
- User-facing help, known limits, release identity and support claims consistent with the accepted implementation. No unverified functionality labelled complete.
- Successful required PR/main verification and publication of the exact accepted artifact, with live-byte/worker reconciliation. Use current evidence where inputs are unchanged.

Readiness is **accepted and published**. The user confirmed the [matrix-only scope](GA_SUPPORT_MATRIX.md) on December 10. All three tasks in the [readiness register](GA_READINESS.md) are closed, with the final source/artifact evidence in [GA_ACCEPTANCE.md](GA_ACCEPTANCE.md). Work beyond the matrix is excluded unless explicitly requested.

## Original critical path and dates

| Target | Outcome |
| --- | --- |
| December 10–12 | Consolidate the existing source/test/failure evidence into a finite GA blocker list and explicit supported-format matrix. Rank reproducible defects by data safety, everyday workflow impact and supported interchange. |
| By December 22 | Finish agreed GA implementation and compatibility blockers in coherent batches. Stop optional expansion; record any newly discovered scope/schedule conflict promptly. |
| December 23–27 | Stabilize the candidate, resolve remaining failures, align help/support claims and complete acceptance/publication evidence. |
| December 28 or earlier | Target GA publication if all acceptance criteria are met. |
| December 29–31 | Contingency for blocking defects or deployment problems. |
| January 1, 2027 | User's hard GA deadline. |

The old 6–12 week compatibility estimate describes broader engineering possibilities and does not fit the remaining GA calendar. Do not promise all eight compatibility families by January 1. Required supported workflows must be completed; optional/native-dialect research and demonstrated external-editor losses must be classified explicitly in the matrix rather than silently dropped or allowed to consume the deadline. Raise a concrete scope conflict as soon as evidence establishes one.

## Execution rules

Choose work because it closes an identified GA acceptance gap. Each blocker needs a reachable trigger, expected/observed behavior, affected version and reproducing or deterministic source evidence. Prefer fixes that resolve a class of failures. Missing test coverage, hypothetical detached callbacks and cosmetic preference alone do not create a product blocker.

Keep status reports short: blockers closed, blockers remaining, next critical-path action and any schedule risk. Avoid repeated whole-suite execution for unchanged inputs; GitHub-owned required gates still apply. A clean check is evidence for its tested scope, not a universal parity or physical-device certification.

Continue solo. Preserve originals, existing storage/database/session/backup identifiers, fonts, origins, private Site and mobile safe areas. Icon redesign remains cancelled and Windows recovery remains excluded. No background watcher or new service/account requirement is introduced.
