# Bounded custom uniform margins

## Established gap

Published runtime `22934fade1c974f4fc884922aab0cf9f9f7d2351` accepts only 15/22/25.4/30 mm. Other ordinary uniform values, such as 20 mm or 1.25 inches (31.75 mm), normalize to 22 mm or refuse native section projection. This is the existing custom-margin compatibility gap, not an optional interface refinement. Supporting a bounded numeric range closes this class rather than introducing presets one at a time.

## Representation and controls

Document and section margins accept 5–50 mm, rounded to 0.001 mm in the existing numeric field. The lower bound keeps a positive page inset; the upper bound leaves positive content space on every supported paper/column configuration. Defaults remain 22 mm, and absent/blank section margins inherit. Page and section tools use numeric fields; invalid drafts produce inline feedback without applying or inserting anything. Page margins cannot be blank. No schema, database, storage identifier, font or backup-envelope change is introduced. Older app builds still normalize newly supported values to their old default; preserve originals and use the updated app.

Native Word stores integral twips. Imported nonpreset values reflect that precision, rounded to 0.001 mm (20.5 mm becomes 20.496 mm after its 1162-twip representation). Re-export must preserve the same twips without cumulative drift. Legacy presets and range boundaries snap only within native rounding tolerances; ordinary values such as 21.9 mm no longer snap to 22 mm. Small custom Word margins use furniture distances inside the margin. Existing 15/22/25.4/30 mm furniture behavior stays unchanged.

Uniform native sides retain existing geometry tolerances. Asymmetric margins, values outside the range, arbitrary paper, nested Word geometry and complex furniture remain explicitly limited.

## Acceptance work

Five new Node cases cover bounded parsing/types/defaults/inheritance, native-unit rounding, independent raw ODT masters and asymmetric fallback, repeated native Word twips with small-margin furniture, sanitized sharing, backups, nested ODT inheritance and immutable originals. Existing negative tests replace now-supported in-range values with genuinely out-of-range values; asymmetric and other refusal assertions remain enforced.

A five-profile browser workflow checks ODT/Word downloads and measured page geometry, saving/reloading fractional margins, invalid page/section drafts without mutation, blank section inheritance and custom section insertion. Existing preset browser cases use the numeric controls and retain their original assertions.

Four independent Office controls author 5/20.5/5 and 50/31.75/50 mm master runs with plain headers/footers directly in the committed raw ODT seed, then require native sizes/margins, schema validation and existing strict PDF comparisons. Word expectations explicitly use its quantized imported value where needed; existing probes keep exact margin checks. No render comparison or geometry tolerance is relaxed.

Published through PR #65 on December 9, 2026. Accepted PR source `0650ee2d71f5daa71c8dac7fd54154ee2cab9a51` passed CI 48424287866; merged runtime `b862cdc0c6bbdc5514b05a33e14d152d814fb096` passed main CI 48426182824. Both passed 845 Node regressions, 20 tooling checks, all 395 browser cases without flaky results and 30 actual LibreOffice exchanges. Pages 48428060391 promoted exact artifact 16343144114 (50,280,723 bytes), archive SHA-256 `8ab6f51a5ddb98bedaa1d91f4663c595cb58409735c366eb4816d2f5a20f7227`. GitHub verified all 56 live shell/worker URLs and cache `ca83b1f4ad534988`.

See [release record](RELEASE_2026_12_09_CUSTOM_MARGINS.md). No local suite/build/browser/Office probe ran.

## Initial verification diagnosis

PR run 48423384179 retained a failed exact Node assertion and Word minimum-margin control. The expected conversion was miscalculated as 20.497 mm; 1162 × 25.4 / 1440 is 20.496388… mm, or 20.496 mm at model precision. Inspection of the retained generated and actual Writer-resaved DOCX XML found identical 283/1162/283 left-margin twips. The corrected expectation matches that arithmetic; native values, rendering policies, exact checks and tolerances are unchanged. The failed artifact is not eligible for promotion.
