# Backstage Home — [20261213-0408.401](https://github.com/iiankehn/slate-forge-web/releases/tag/20261213-0408.401)

File Home brings blank documents, import, recent work and built-in and saved template cards into one view. The thumbnails use the actual starter content and plain-text excerpts. The full Documents library uses the existing search, scope, sort, pagination and recently deleted routes.

Close restores focus to the control that opened File. Backstage shares the current appearance palette with Settings. In narrow portrait layouts File aligns with the mode, Compact and collapse controls using a 44-pixel minimum touch target. Existing document styles, saved-template actions, export, backups, recovery and storage behavior retain their existing pathways.

GitHub verification covers File Home, the full library, template creation and management, import, search and empty states, saving, close and focus. Screenshots cover light and Midnight across browser profiles.

[PR #101](https://github.com/iiankehn/slate-forge-web/pull/101) passed [PR checks](https://github.com/iiankehn/slate-forge-web/actions/runs/49062408082) and [main checks](https://github.com/iiankehn/slate-forge-web/actions/runs/49065057096). Each passed 906 Node tests, 20 tooling checks, 615 browser cases across five profiles and LibreOffice Writer exchange checks. Reviewed Home in light and Midnight, the full Documents library in light and Settings in Midnight across desktop Chromium, Firefox and WebKit and phone Chromium and WebKit. Phone profiles exercised touch in both ribbon modes and a shortened viewport while editing to approximate keyboard space. Physical iPhone keyboard behavior and assistive technology were outside this verification. [Screenshot artifacts](https://github.com/iiankehn/slate-forge-web/actions/runs/49062408082#artifacts).

The earlier Firefox run exposed a layout shift when a save notice disappeared above Settings controls. The accepted layout places the notice below those controls and preserves access to saving details. Firefox on the accepted PR reached the GitHub job time limit. A targeted rerun on the same source completed all 123 cases with zero flaky results. [Earlier Firefox evidence](https://github.com/iiankehn/slate-forge-web/actions/runs/49061046500/job/150912868945).

[Pages and live verification](https://github.com/iiankehn/slate-forge-web/actions/runs/49066482774) promoted artifact `16656000536` (50,295,754 bytes) from main run 49065057096, attempt 1, commit `68c2c79b99ca2f32060c7c149bd1009ab428cbba`. Archive SHA-256 `8aed22a16aa43eff0512b7f2d5e31a9e3b834ef51a964f3b6e0930edae102207`. All 56 live shell and worker URLs matched. Worker cache digest `5f88d33c00a0f6bf`.

The accepted PR source was `a974c10bf1c46f66f44368f5167f1fe8af75d8a3`. [Preference ownership and handoff](SETTINGS.md).
