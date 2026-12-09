# One-inch document and section margins

## Established gap

At published runtime `00305e0f8f79dce238fcbe4dfac8141812ba2c7c`, `normalizeLayout({margin:25.4})` selects 22 mm because its whitelist contains only 15/22/30. The same whitelist in `sectionAttrs`, section geometry and native ODT/Word import drops or refuses a one-inch override. A native document with uniform one-inch margins therefore cannot retain that geometry through the supported editor model. This is a deterministic source-proven compatibility gap, within the existing custom-margin inventory family, rather than a hypothetical dialog callback failure.

## Bounded change

Add 25.4 mm (one inch) to the existing uniform-margin values. Keep 22 mm as the default. Page design and section tools offer a labelled one-inch choice. ODT and Word imports recognize the value within their existing native-unit tolerances; Word output emits exactly 1440 twips. Geometry, measured preview, media bounds and native export continue using the existing numeric margin field and active section dimensions.

No storage/schema/backup-envelope migration is introduced. Existing values, defaults and absent section overrides keep their behavior. New one-inch records use the existing numeric field; older app builds that predate this support still coerce that value to their supported default. Preserve original files/backups and the existing app/hosting/storage identities. Arbitrary, asymmetric and other custom margins, custom paper, nested Word geometry and complex furniture remain outside this change.

## Acceptance work

Four Node regressions cover exact normalization and unchanged defaults/refusals; independent raw ODT document/section masters including `1in` units and asymmetric fallback; repeated native ODT/Word cycles with exact 1440-twip output; sanitized HTML, sharing, backups and original preservation. A five-profile browser workflow checks native download/reopen, three-page measured geometry, automatic saved reopening, page-design and section choices.

Two additional Office cases independently transform the committed orientation seed's middle master to Letter landscape with 25.4 mm margins. They use native XML rather than constructing the source through the importer/exporter under test. The ODT case requires schema validation and pixel-identical raw/normalized/resaved PDFs; the Word case requires exact generated-DOCX/resaved PDF equality and native section sizes/margins. Existing 22 Office cases and negative geometry assertions remain required. No tolerance or render policy is relaxed.

Published through PR #63 on December 9, 2026. Accepted PR source `148195d10cdbd1185b0eec917beb52159a461e14` passed CI 48407317886; merged runtime `1cdf61f1e08255206faecb84e4a1ad71fd8c5294` passed main CI 48409297968. Both passed 834 Node regressions, 20 tooling checks, all 385 browser cases without flaky results and 24 actual LibreOffice exchanges. Pages 48411133848 promoted exact artifact 16337376779 (50,280,277 bytes), archive SHA-256 `5a3860b971e0333071ebaec2614e2ada4a303d79f182ebbc702c266d7ff8e049`. GitHub verified all 56 live shell/worker URLs and cache `ead91f49f0a9ffd8`.

See [release record](RELEASE_2026_12_09_ONE_INCH_MARGINS.md). No local suite/build/browser/Office probe ran.
