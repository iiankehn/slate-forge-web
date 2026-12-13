# Ribbon modes — [20261213-0148.389](https://github.com/iiankehn/slate-forge-web/releases/tag/20261213-0148.389)

Essentials is the default ribbon mode. It keeps the everyday writing, insert, layout, review, view and command search controls. Expanded adds contents, footnotes, sections, comparison, redaction, PDF forms, OCR, drawing, snippets and design templates. Command search still reaches those tools in either mode.

The ribbon selector and File → Settings → Appearance share one browser preference. Compact and collapse keep their own behavior. File opens Backstage and the Slate Forge mark is static. The adjacent collapse button has an accessible state and label.

GitHub verification covers the editor entry point, both modes, saved preferences, Settings synchronization, focus, search and the five desktop and phone profiles.

[PR #99](https://github.com/iiankehn/slate-forge-web/pull/99) passed [PR checks](https://github.com/iiankehn/slate-forge-web/actions/runs/49050364400) and [main checks](https://github.com/iiankehn/slate-forge-web/actions/runs/49053008298). Each passed 906 Node tests, 20 tooling checks, 600 browser cases across five profiles and LibreOffice Writer exchange checks. PR attempt 1 reached 118 passing desktop WebKit cases before the GitHub job timed out. Attempt 2 reran only desktop WebKit and its verification dependency on the same source. Desktop WebKit passed all 120 cases with zero flaky results. Browser coverage includes the fresh Essentials default, command search, live Expanded mode, packing at narrow widths, collapsed mode, saved preference, Settings synchronization, focus and document preservation. Essentials and Expanded screenshots were reviewed across desktop Chromium, Firefox and WebKit and phone Chromium and WebKit. This evidence uses browser profiles and simulated safe areas. Physical-device and assistive-technology checks were outside this run.

[Pages and live verification](https://github.com/iiankehn/slate-forge-web/actions/runs/49054265257) promoted artifact `16650516588` (50,292,149 bytes) from main run 49053008298, attempt 1, commit `3b5430cac7e237919f4634280bc814f1ed466a07`. Archive SHA-256 `7820c3b667554971e3e8b7aed81a2928e87a286fa65db81c2c43cb81e1e0757e`. All 56 live shell and worker URLs matched. Worker cache digest `4732fa999929406a`.

The accepted PR source was `3263bc2d5a23affe918ff1285d6e525b01fe79fd`. [Preference ownership](SETTINGS.md).
