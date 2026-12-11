# Page-number styles

This batch adds decimal, lower/uppercase Roman and lower/uppercase alphabetic footer labels. Published through PR #45 from runtime `7bbcc1e81091371f32c7c2b65990102eb2ed7f8f`. See [release evidence](RELEASE_2026_12_04_PAGE_NUMBER_STYLES.md) for exact PR/main/Pages verification.

Page design selects a document style; Insert section selects an explicit style or inherits. `pageNumberStyle` is optional in layout and section data, with the legacy layout/section defaults unchanged when absent. An explicit decimal section can override a Roman parent. Roman labels use subtractive notation; alphabetic labels use Word-compatible a…z, aa, bb…zz, aaa, bbb… progression. Styles change the displayed label, never the logical count. Existing restart bounds 1–9999, hidden-page counting, physical preview labels and continuation after scope remain unchanged.

Native ODT writes supported page-layout and footer field formats and restores parent scope in nested sections. Raw ODT imports current field/page-layout declarations. Native Word uses section page-number formats and preserves first-section/document defaults; omitted section numbering settings inherit the preceding format, while restart values remain events rather than inherited settings. Nested Word overrides explicitly refuse export. Unknown formats, sequential-letter modes, field offsets, chapter prefixes and first/even-page/complex furniture retain guarded fallbacks. Sequential DOCX remains refused.

Saving, sanitized HTML, editable sharing and workspace backups retain optional style data. Storage/database/session identifiers and backup envelopes are unchanged. Older builds can ignore the optional fields; originals, review/history and backups are preserved. Fonts, mobile safe areas and hosting identities are unchanged.

Authored checks cover strict input/label boundaries, repeated native and editor round trips, parent restoration, current raw/native edits, backup/sharing retention, hidden restarted pages and physical labels. Browser coverage downloads both native formats and saves/reopens them. Eight independent raw XML Office controls cover subtractive Roman 49 (xlix/XLIX) followed by decimal 50 and Word-compatible alphabetic 28 (bb/BB) followed by decimal 29. ODT raw/normalized/actual-resaved and Word generated/actual-resaved comparisons must retain the strict existing render policy. These required checks passed in the accepted PR and main runs. Routine execution belongs to GitHub; work remains solo.

## Verification record

Initial PR run [47409326292](https://github.com/iiankehn/slate-forge-web/actions/runs/47409326292), source `681bfff0507667d059e77b824c1b292c69003406`, passed build, tooling and all 22 initial Office exchanges. Node passed 788 of 789 cases and failed the new unsupported raw-format refusal: the fallback's decimal-looking values could enter page-run projection without checking native numbering support. The repair carries an internal support flag into the planner and retains the warned fallback; refusal assertions are unchanged. New controls strengthen the original below-26 values to subtractive Roman 49 and alphabetic 28; the existing fourteen Office cases retain their policies. At that superseded checkpoint, final verification remained pending; accepted evidence is recorded below.

Boundary run [47410362652](https://github.com/iiankehn/slate-forge-web/actions/runs/47410362652) passed all 789 Node regressions and the subtractive Roman controls but caught a real letter-format disagreement at 28. ODT raw/normalized/resaved output used `ab`; Word direct/resaved output used `bb`. Retained Office artifact `15881713734` contains the failed source/PDF/resave/text reports. The supported alphabetic representation now follows native Word repeat-letter semantics and emits explicit ODF `style:num-letter-sync="true"`; sequential-letter ODF remains an explicit unsupported fallback. The new independent raw controls and preview formatter require `bb/BB` at 28 rather than claiming equivalence between the two dialects. Strict render comparisons remain unchanged.

## Published acceptance

PR CI 47411643312 and main CI 47413318993 passed 789 Node regressions, 20 tooling checks, all 285 browser cases without flaky results and 22 actual LibreOffice 24.2.7.2 exchanges. No local routine suite ran.

Pages [47415193408](https://github.com/iiankehn/slate-forge-web/actions/runs/47415193408) published exact main artifact `15882358804` (50,272,853 bytes), archive SHA-256 `05cbc4ecbd6657bd572f38e7a38eb14deaae4c4825130041322fe743806a720a`, from runtime `7bbcc1e81091371f32c7c2b65990102eb2ed7f8f` without rebuilding or repeating browser checks. GitHub verified all 56 live shell/worker URLs and reconciled cache `4a3a94726be07739` on its first publication check. The release is live at https://slate-web.iiankehn.com/ . The separate private Site, public origin and existing hosting identities are unchanged.

[The release note](RELEASE_2026_12_04_PAGE_NUMBER_STYLES.md) retains the failed representation history and actual evidence bounds. No background watcher remains.

The later [nested Word style extension](NESTED_WORD_NUMBER_STYLES.md) supports style overrides at nested new-page boundaries with parent restoration. Changed continuous styles and nested restarts retain their limits.
