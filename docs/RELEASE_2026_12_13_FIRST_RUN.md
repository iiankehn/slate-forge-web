# First-run setup — [20261213-0244.394](https://github.com/iiankehn/slate-forge-web/releases/tag/20261213-0244.394)

First run introduces the editor, templates, drawing and PDF tools, local saving, offline preparation and backups. The introduction uses a miniature interface built from the app’s own commands, icons and theme colors.

Personalization uses the same live controls as File Settings. Choose a theme, accent and ribbon mode, with dark paper and default editing view under More personalization. The Ready screen offers Start writing and a separate quick tour. Existing users can replay setup from Help & setup.

Verification covers the real editor entry point, skip, optional tour, both directions through setup, Settings replay, focus, live preview, persistent preferences and document preservation. Screenshots cover all five browser profiles.

[PR #100](https://github.com/iiankehn/slate-forge-web/pull/100) passed [PR checks](https://github.com/iiankehn/slate-forge-web/actions/runs/49056383849) and [main checks](https://github.com/iiankehn/slate-forge-web/actions/runs/49057885600). Each passed 906 Node tests, 20 tooling checks, 605 browser cases across five profiles and LibreOffice Writer exchange checks. Reviewed light Welcome, light and Midnight Personalize and Midnight Ready in desktop Chromium, Firefox and WebKit and phone Chromium and WebKit. These checks use browser profiles and simulated safe areas. Physical devices and assistive technology were outside this verification.

The initial phone screenshots exposed hidden storage guidance. The accessibility gate exposed low contrast on a hovered setup action. The accepted revision keeps the guidance visible and preserves accent contrast on hover. [Screenshot artifacts and PR verification](https://github.com/iiankehn/slate-forge-web/actions/runs/49056383849#artifacts).

[Pages and live verification](https://github.com/iiankehn/slate-forge-web/actions/runs/49059117633) promoted artifact `16651889297` (50,294,074 bytes) from main run 49057885600, attempt 1, commit `57c9558e5de6b51a6d145131288d0bf21874cd5c`. Archive SHA-256 `3895a4c1166cba98a7578a4f35086b47a84e17ddc7850f30db17c04f21e27396`. All 56 live shell and worker URLs matched. Worker cache digest `8e6fcfa02ea3a48e`.

The accepted PR source was `96728f3142e61883c5d08c32b5626fb38bf29b06`. [Preference ownership and handoff](SETTINGS.md).
