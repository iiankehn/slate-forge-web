# Next-session handoff — Slate Forge Web

## Published one-inch margins — December 9, 2026

PR #63 is merged and live. Accepted PR source `148195d10cdbd1185b0eec917beb52159a461e14` passed CI 48407317886; merged runtime `1cdf61f1e08255206faecb84e4a1ad71fd8c5294` passed main CI 48409297968. Both passed 834 Node regressions, 20 tooling checks, all 385 browser cases without flaky results and 24 actual LibreOffice exchanges. Pages 48411133848 promoted exact artifact 16337376779 (50,280,277 bytes), archive SHA-256 `5a3860b971e0333071ebaec2614e2ada4a303d79f182ebbc702c266d7ff8e049`. GitHub verified all 56 live shell/worker URLs and cache `ead91f49f0a9ffd8`.

Uniform one-inch (25.4 mm) margins now survive document/section normalization, native ODT/Word import, editing, measured preview, saving, sharing and export. Previously they fell back to 22 mm or refused native section projection. Page and section controls offer the value; Word emits exactly 1440 twips. The 22 mm default and existing numeric storage/backup representation remain unchanged. Other custom/asymmetric margins, custom paper and nested Word geometry remain explicit limits. See [scope and evidence](ONE_INCH_MARGINS.md), [release record](RELEASE_2026_12_09_ONE_INCH_MARGINS.md) and [remaining work](PROJECT_STATUS.md).

Continue toward completion through concrete documented compatibility gaps. The original UI requests remain implemented; do not invent more UI batches from hypothetical stale callbacks or missing coverage alone. Preserve originals, existing storage/database/session/backup identifiers, fonts, origins, private Site and mobile safe areas. Work solo with GitHub-owned verification and no background watcher. Icon redesign remains cancelled; Windows recovery remains excluded.

## Evidence-based scope review — December 9, 2026

The user requires actual gaps, not invented work. Review of the original UI requests against current source and published evidence established no additional blocking UI defect. The scoped audit is closed; the rolling 2–4 day UI estimate is withdrawn. Recent keyboard/form/stale-callback improvements remain published refinements, not an automatic template for more feature batches. New fixes need a reachable trigger and observed/source-proven failure; missing test coverage alone is not a product defect.

See [UI acceptance review](UI_ACCEPTANCE_REVIEW.md) for the requirement/source/evidence mapping and its limits. All 48 unique ribbon routes have existing dispatch/target references; this does not certify every platform action. The documented native-format refusals and retained external-editor losses remain real compatibility limits. Continue only from a concrete unsupported case and bounded evidence. Preserve solo/GitHub-owned verification, originals, storage/backup formats, fonts, origins and mobile fixes. Icon redesign remains cancelled; Windows recovery remains excluded. Runtime/publication evidence is unchanged by this documentation review.

## Published Go to page validation — December 9, 2026

PR #62 is merged and live. Accepted PR source `b2a15252249b3c8ca388aa4eb3a504e2dc548d8f` passed CI 48263982882; merged runtime `00305e0f8f79dce238fcbe4dfac8141812ba2c7c` passed main CI 48265705164. Both passed 830 Node regressions, 20 tooling checks, all 380 browser cases without flaky results and 22 actual LibreOffice exchanges. Pages 48267320350 promoted exact artifact 16264794561 (50,280,230 bytes), archive SHA-256 `ecb1ae12cab78017dd21e0dad8c9ad570477773ec71d474417e4a1402d7d882d`. GitHub verified all 56 live shell/worker URLs and cache `e08c914ac4db52f8`.

Go to page uses native Enter submission and inline whole-number/range validation, with accessible error state cleared when the entry changes. Escape cancels the draft. Submission checks the opening editor, workspace/document record and dialog lifetime. Detached/replaced forms are inert, and changed documents require reopening. Same-document reflow uses the current physical editing page count. Printed page labels, content, layout, fonts, storage/backup formats and native-format support are unchanged. This audit follow-up is complete; the final usability/command audit continues.

Keep the existing app icon: redesign remains cancelled. Preserve originals, storage/database/session/backup identifiers, preference keys, fonts, mobile safe areas and hosting identities. Work solo with GitHub-owned verification, no background watcher and no Windows recovery task. See [release evidence](RELEASE_2026_12_09_PAGE_ENTRY.md), [interface guide](UI_WORKSPACE_CLEANUP.md#go-to-page-validation-continuation) and [remaining scope](PROJECT_STATUS.md).

## Published Outline keyboard navigation — December 9, 2026

PR #61 is merged and live. Accepted PR source `b2c365474e6a00d00ea8d2f56a200f90baafc4cd` passed CI 48237880973; merged runtime `5e8ccd60232b5de81aea4311633ac2808cab0c44` passed main CI 48239053518. Both passed 830 Node regressions, 20 tooling checks, all 375 browser cases without flaky results and 22 actual LibreOffice exchanges. Pages 48240198474 promoted exact artifact 16253567459 (50,279,970 bytes), archive SHA-256 `3628a5ad6d8479efeab01d70c184b185512d2be23af22b77ee175f796b99cf98`. GitHub verified all 56 live shell/worker URLs and cache `e67bebc9ff58860a`.

Outline opens with its heading search focused. Up/Down move through matches, Home/End select the first/last row, and Enter jumps to a current heading and returns writing focus. Empty results preserve the selection. Detached/replaced rows and stale document contexts cannot navigate. IME, modified and handled keys retain their behavior; mobile still closes the panel after a jump. Content, fonts, storage/backup formats and native-format support are unchanged. This audit follow-up is complete; the final usability/command audit continues.

Keep the existing app icon: redesign remains cancelled. Preserve originals, storage/database/session/backup identifiers, preference keys, fonts, mobile safe areas and hosting identities. Work solo with GitHub-owned verification, no background watcher and no Windows recovery task. See [release evidence](RELEASE_2026_12_09_OUTLINE_KEYBOARD.md), [interface guide](UI_WORKSPACE_CLEANUP.md#outline-keyboard-continuation) and [remaining scope](PROJECT_STATUS.md).

## Published page/paragraph Apply protection — December 8, 2026

PR #60 is merged and live from runtime `afcfa0319d4e8d97ffa4d620eebad3bd44ac7946`. Accepted PR source `984c0f16d1f6dec1ceb1103a1bc76416a6ad9ec7` passed CI 48155794097; main CI 48157771294 passed 827 Node regressions, 20 tooling checks, all 370 browser cases without flaky results and 22 actual LibreOffice exchanges. Pages 48159684469 promoted exact artifact 16213776766 (50,279,527 bytes), archive SHA-256 `2152e251542d8fffa255f8871cddedf1f24dd8676c9013036e4c8ffb0109c3ff`. GitHub verified all 56 live shell/worker URLs and cache `a615526eb94bf5a3`.

Paragraph Apply/Clear use their opening selection. Editing the document requires reopening the panel; stale drafts are refused inline. Successful actions refresh their snapshot for further adjustments. Page design guards its document context and owned fields, while allowing content edits, resize normalization and unrelated heading-color changes. Closed/replaced callbacks are inert and open dialogs keep background actions blocked. Saved content/layout representations, fonts, storage/backup formats and native-format support are unchanged. This audit follow-up is complete; the final usability/command audit continues.

Keep the existing app icon: redesign remains cancelled. Preserve originals, storage/database/session/backup identifiers, preference keys, fonts, mobile safe areas and hosting identities. Work solo with GitHub-owned verification, no background watcher and no Windows recovery task. See [release evidence](RELEASE_2026_12_08_PANEL_APPLY_GUARDS.md), [interface guide](UI_WORKSPACE_CLEANUP.md#design-panel-apply-protection-continuation) and [remaining scope](PROJECT_STATUS.md).

## Published design-panel dismissal — December 7, 2026

PR #59 is merged and live from runtime `ad8af48dffc800c910a10d233540c6c2ccaac438`. Accepted PR source `d66be90615508c004b2db4e1fb4d1a29798c6736` passed CI 47718113165; main CI 47719176319 passed 827 Node regressions, 20 tooling checks, all 360 browser cases without flaky results and 22 actual LibreOffice exchanges. Pages 47720191549 promoted exact artifact 16016787077 (50,279,074 bytes), archive SHA-256 `03cbeb42daf0cb3f767166c128674904f1ee356aeeaf4ff06f2a3ff2d894c3f4`. GitHub verified all 56 live shell/worker URLs and cache `5eb8edb1aaad2f76`.

Escape and Close design panel now dismiss the inspector and return focus to writing while retaining the current editor selection. Closing does not apply page/paragraph drafts. Open dialogs, already-handled keys, IME composition and modified/repeated keys retain their own handling. Hidden panels leave Escape available to other controls. Saved content/styles, fonts, storage/backup representations and native-format support are unchanged. This audit follow-up is complete; the final usability/command audit continues.

Keep the existing app icon: redesign remains cancelled. Preserve originals, storage/database/session/backup identifiers, preference keys, fonts, mobile safe areas and hosting identities. Work solo with GitHub-owned verification, no background watcher and no Windows recovery task. See [release evidence](RELEASE_2026_12_07_PANEL_DISMISSAL.md), [interface guide](UI_WORKSPACE_CLEANUP.md#design-panel-dismissal-continuation) and [remaining scope](PROJECT_STATUS.md).

## Published Word count goal controls — December 6, 2026

PR #58 is merged and live from runtime `261a06884c40bc0b75d9a103f76bfc6d59fe4ed4`. Accepted PR source `edbcce89aeac71e2da7f92297798f473ec48b8e6` passed CI 47701416278; main CI 47702491414 passed 824 Node regressions, 20 tooling checks, all 355 browser cases without flaky results and 22 actual LibreOffice exchanges. Pages 47703503887 promoted exact artifact 16010155757 (50,278,831 bytes), archive SHA-256 `c41951767777cbdb11d6eaf52ddb8fb43bb8ff29a58644186ebd2b15b123fbb1`. GitHub verified all 56 live shell/worker URLs and cache `26d5120e104d8a4c`.

Word count uses a plain title, native Enter goal submission and inline integer/range validation. Escape cancels drafts, and 0 still turns the goal off. Submission checks the opening editor, workspace, document record and dialog lifetime. Goal metadata, autosave, counting exclusions, storage/backup formats and native-format support are unchanged. The shortcut list retains its existing single Command search entry. This audit follow-up is complete; the final usability/command audit continues.

Keep the existing app icon: redesign remains cancelled. Preserve originals, storage/database/session/backup identifiers, preference keys, fonts, mobile safe areas and hosting identities. Work solo with GitHub-owned verification, no background watcher and no Windows recovery task. See [release evidence](RELEASE_2026_12_06_WORD_GOAL.md), [interface guide](UI_WORKSPACE_CLEANUP.md#word-count-and-goal-continuation) and [remaining scope](PROJECT_STATUS.md).

## Published text-color state and automatic reset — December 6, 2026

PR #57 is merged and live from runtime `2c9fe9e0b9e8db32334c0a131f6b9b0c4e632e0b`. Accepted PR source `6d85a1140beb3f21cbd298def9d289c125d84f3a` passed CI 47632845581; main CI 47633768969 passed 824 Node regressions, 20 tooling checks, all 350 browser cases without flaky results and 22 actual LibreOffice exchanges. Pages 47634643404 promoted exact artifact 15979914846 (50,278,543 bytes), archive SHA-256 `17fc1d0c74eb18bf40a81cec4d49bb7bfc3d2e1e23ac3cc2e75d9755f1b7a7ea`. GitHub verified all 56 live shell/worker URLs and cache `9dbd77f60766864b`.

The ribbon color field and underline follow inherited body/heading colors, explicit text and pending typing colors. Mixed/translucent selections have a striped indicator and accessible description. Automatic text color removes only explicit color marks, preserving other formatting and existing style defaults. It is disabled without an override or in code blocks. Font assets, defaults, storage/backup formats and native-format support are unchanged. This color-state audit follow-up is complete; the final usability/command audit continues.

Keep the existing app icon: redesign remains cancelled. Preserve originals, storage/database/session/backup identifiers, preference keys, fonts, mobile safe areas and hosting identities. Work solo with GitHub-owned verification, no background watcher and no Windows recovery task. See [release evidence](RELEASE_2026_12_06_TEXT_COLOR.md), [interface guide](UI_WORKSPACE_CLEANUP.md#text-color-state-continuation) and [remaining scope](PROJECT_STATUS.md).

## Published effective font-family display — December 6, 2026

PR #56 is merged and live from runtime `8ba761bc2085c0b7593f69e22be1b17b8a80a8b1`. Accepted PR source `edacff8684a067e59663b8b9d25e00d223f5d71c` passed CI 47625724673; main CI 47626430899 passed 820 Node regressions, 20 tooling checks, all 345 browser cases without flaky results and 22 actual LibreOffice exchanges. Pages 47627396037 promoted exact artifact 15978375196 (50,277,861 bytes), archive SHA-256 `0e1ee05415f807cf476c9e5a616eba885ae7ec7b39d3b329fe15bc0e682fc628`. GitHub verified all 56 live shell/worker URLs and cache `16a432fab54bc457`.

The text-font field follows inherited body and heading families, explicit text formatting and pending typing marks. Different selected families show Mixed. Document font remains an explicit reset action. Safe custom/international names retain their existing representation; document/heading defaults, font assets, storage/backup formats and native-format support are unchanged. This audit follow-up is complete; the final usability/command audit continues.

Keep the existing app icon: redesign is cancelled by the user. Preserve originals, storage/database/session/backup identifiers, preference keys, fonts, mobile safe areas and hosting identities. Work solo with GitHub-owned verification, no background watcher and no Windows recovery task. See [release evidence](RELEASE_2026_12_06_FONT_FAMILY.md), [interface guide](UI_WORKSPACE_CLEANUP.md#effective-font-family-continuation) and [remaining scope](PROJECT_STATUS.md).

## Scope decision — December 6, 2026

The user cancelled the app icon redesign. Keep the existing icon; no redesign or replacement assets are planned. Remaining UI work is the final usability/command audit and defects it reveals, estimated at 2–4 working days of solo effort. Compatibility estimates are unchanged. This supersedes earlier references to a separate/pending icon redesign and the 3–7 day combined audit/icon estimate. See [current project status](PROJECT_STATUS.md).

## Published alignment buttons and effective font size — December 6, 2026

PR #55 is merged and live from runtime `c2c01479a24e8c03decdc3fcbe5c6a4ab588426a`. Accepted PR source `1cacd5fd280c062d9e5b5bee3a4ad798dd318300` passed CI 47622626776; main CI 47623367955 passed 817 Node regressions, 20 tooling checks, all 340 browser cases without flaky results and 22 actual LibreOffice exchanges. Pages 47624191342 promoted exact artifact 15976064778 (50,277,587 bytes), archive SHA-256 `e48603d65a4afd47b6656b1c7f2836f708afb408a6109de29c12fa66b8072b4a`. GitHub verified all 56 live shell/worker URLs and cache `dbe954e86bd8f00a`.

Paragraph alignment has four labelled icon buttons with current pressed states and preserved writing selection. Font size reports rendered inherited body/heading sizes, explicit fractional sizes and pending typing marks; mixed selections show Mixed. Document size removes an explicit size. Font defaults, serialized text, storage/backup representations and native-format support are unchanged. The original code-block browser check selected both code and the generated trailing paragraph; the corrected scenario verifies a caret inside code before the unchanged disabled assertion. Firefox also exposed explicit 12.5pt text being displayed as 12.49pt after computed-pixel quantization; exact explicit sizes are now retained, with inherited sizes still measured. Failed evidence and unchanged exact-size assertions are retained.

The requested toolbar batch is complete. UI closeout and compatibility work are separated in [project status](PROJECT_STATUS.md): approximately 3–7 working days for UI audit/icon closeout, and a low-confidence 6–12 weeks for a prioritized bounded compatibility milestone. These are effort estimates, not universal-fidelity promises or background schedules. Preserve originals, storage/database/session/backup identifiers, preference keys, fonts, mobile safe areas and hosting identities. Work solo with GitHub-owned verification, no background watcher and no Windows recovery task. See [release evidence](RELEASE_2026_12_06_ALIGNMENT_SIZE.md) and [interface guide](UI_WORKSPACE_CLEANUP.md#alignment-and-effective-size-continuation).

## Published Font settings submission — December 6, 2026

PR #54 is merged and live from runtime `197ef787830efdb0051fcce2e584e92299f1b8c9`. Accepted PR source `ed410fce36c3e3832fc4b23154dbe802d754e539` passed CI 47617875681; main CI 47618665504 passed 813 Node regressions, 20 tooling checks, all 330 browser cases without flaky results and 22 actual LibreOffice exchanges. Pages 47619345532 promoted exact artifact 15974074528 (50,276,771 bytes), archive SHA-256 `5596e7fa4accb5fb1a90dc844811bb598bd0e4d674a0e8549ae991fc19ba6489`. GitHub verified all 56 live shell/worker URLs and cache `b1e94110c32c0471`.

Font settings supports native Enter submission and inline size validation while retaining fractional sizes. Escape discards drafts. Applying checks the opening editor, immutable document, workspace/document identity and dialog lifetime, then uses the captured selection. A changed document requires reopening the dialog. Explicit color and paragraph-direction behavior, font defaults, native-format representations and storage/backup formats are unchanged.

This font-dialog follow-up is complete. The icon redesign and existing native-format/platform limits remain separate. Preserve originals, storage/database/session/backup identifiers, preference keys, fonts, mobile safe areas and hosting identities. Work solo with GitHub-owned verification, no background watcher and no Windows recovery task. See [release evidence](RELEASE_2026_12_06_FONT_DIALOG.md) and [interface guide](UI_WORKSPACE_CLEANUP.md#font-dialog-continuation).

## Published Find keyboard controls — December 5, 2026

PR #53 is merged and live from runtime `8ebff1437af474359fcea84f6d2ad91ba83fc6c0`. Accepted PR source `6cdef2234a43f15e0952f8a6a24c41b906208d58` passed CI 47581717915; main CI 47582955480 passed 813 Node regressions, 20 tooling checks, all 325 browser cases without flaky results and 22 actual LibreOffice exchanges. Pages 47583700488 promoted exact artifact 15959461318 (50,276,544 bytes), archive SHA-256 `25727eb581f8ab288405e3fe2e6ccbcefa23ac998c8c54e2ac07c48a0f5407f4`. GitHub verified all 56 live shell/worker URLs and cache `b0c5419b087508dc`.

Find supports Enter for the next match and Shift+Enter for the previous match, wrapping at either end while retaining query focus. Escape closes the bar and returns to writing. Visible shortcut guidance and a named region explain the controls. Replacement remains an explicit button action. Search matching, scoped ranges, revision-aware replacements, storage/backup formats and native export representations remain unchanged.

The initial PR Office dependency download timed out before probes ran; its targeted infrastructure rerun passed, and main passed on its first attempt. Successful first-attempt browser results were retained. This Find follow-up is complete. The icon redesign and existing native-format/platform limits remain separate. Preserve originals, storage/database/session/backup identifiers, preference keys, fonts, mobile safe areas and hosting identities. Work solo with GitHub-owned verification, no background watcher and no Windows recovery task. See [release evidence](RELEASE_2026_12_05_FIND_KEYBOARD.md) and [interface guide](UI_WORKSPACE_CLEANUP.md#find-keyboard-continuation).

## Published dialog keyboard controls — December 5, 2026

PR #52 is merged and live from runtime `e8064d6866befae7a9ccbdf74de15f4979895666`. Accepted PR source `bf3cd821a363c8a04dad0d071c4640ee49de7eb1` passed CI 47568821757; main CI 47569751422 passed 810 Node regressions, 20 tooling checks, all 320 browser cases without flaky results and 22 actual LibreOffice exchanges. Pages 47570541130 promoted exact artifact 15954105549 (50,276,160 bytes), archive SHA-256 `84969e080600dd63ccedc2fb5658ca2d11f3cbd46a2a75518700d808f0e1fdac`. GitHub verified all 56 live shell/worker URLs and cache `dd0bf970aa05f05d`.

Enter applies a link address or saves a template name. Comments keep ordinary Enter for newlines and use Ctrl/Cmd+Enter to add or save. Inline validation keeps drafts visible, and Escape cancels pending link/comment edits. Submission checks the current document/dialog context; unrelated controls cannot submit the forms. Existing mouse workflows, document text, storage/backup formats and native export representations remain unchanged.

This dialog follow-up is complete. The icon redesign and existing native-format/platform limits remain separate. Preserve originals, storage/database/session/backup identifiers, preference keys, fonts, mobile safe areas and hosting identities. Work solo with GitHub-owned verification, no background watcher and no Windows recovery task. See [release evidence](RELEASE_2026_12_05_DIALOG_KEYBOARD.md) and [interface guide](UI_WORKSPACE_CLEANUP.md#dialog-keyboard-continuation).

## Published link editing and writing selection — December 5, 2026

PR #51 is merged and live from runtime `7173c0b22c6445c0e3ab3c1443c317ff4e09b4e9`. Accepted PR source `0bff9a1743465e6e7c221b91ec022af491ff6d1b` passed CI 47558139516; main CI 47559032673 passed 807 Node regressions, 20 tooling checks, all 315 browser cases without flaky results and 22 actual LibreOffice exchanges. Pages 47559908219 promoted exact artifact 15949027223 (50,275,295 bytes), archive SHA-256 `1bb8c0ee002ddf5323ae252520807e07513c74a1b9e73cc81e7527961dafd927`. GitHub verified all 56 live shell/worker URLs and cache `80f6a1fd508d7197`.

Link now prefills an existing target and edits/removes the full link without inserting URL text into its label. Remove is disabled without a selected link, code blocks keep their rich-formatting restriction, and stale document/workspace/dialog snapshots are rejected. Primary ribbon mouse use preserves writing selection; scoped Ctrl/Cmd+A now runs after handled editor events while fields, dialogs, nested editors and IME retain native behavior. The browser workflow checks add/edit/unsafe-URL rejection/removal and Review comments on the unchanged label.

This link/selection follow-up is complete. Superseded failures and stronger selection assertions are recorded in the release evidence. The icon redesign and existing native-format/platform limits remain separate. Preserve originals, storage/database/session/backup identifiers, preference keys, fonts, mobile safe areas and hosting identities. Work solo with GitHub-owned verification, no background watcher and no Windows recovery task. See [release evidence](RELEASE_2026_12_05_LINK_SELECTION.md) and [interface guide](UI_WORKSPACE_CLEANUP.md#link-editing-and-review-action-continuation).

## Published ribbon state and Focus Escape repair — December 5, 2026

PR #50 is merged and live from runtime `e404e40187ef03e96e23f91daf3725945005dd07`. Accepted PR source `2688e6854049fa2ed2a44a954198ba858ca53e57` passed CI 47548772536; main CI 47549735466 passed 801 Node regressions, 20 tooling checks, all 310 browser cases without flaky results and 22 actual LibreOffice exchanges. Pages 47550611539 promoted exact artifact 15945356278 (50,275,079 bytes), archive SHA-256 `ed315082a74dd226e0beb1bd32e5dca94bc70312614133edfeb560492ebeac85`. GitHub verified all 56 live shell/worker URLs and cache `4bbf0550b3be7e90`.

View exposes selected editing/focus/zoom states. Previous page and Next page availability follows scrolling, jumps and page-count changes, and ribbon activation rechecks availability. Phone WebKit caught Escape being skipped in Focus mode after an editor-prevented event; the repair handles Focus Escape before the generic prevented-event skip, while excluding dialogs and IME composition. The original browser assertion and retry policy remain unchanged and passed on PR/main.

This View/page-state follow-up is complete. The icon redesign remains separate; platform clipboard/printing/installation behavior and native-format limits remain explicit. Preserve originals, storage/database/session/backup identifiers, preference keys, fonts, mobile safe areas and hosting identities. Work solo with GitHub-owned verification, no background watcher and no Windows recovery task. See [release evidence](RELEASE_2026_12_05_RIBBON_STATE.md) and [interface guide](UI_WORKSPACE_CLEANUP.md#ribbon-state-audit-continuation).

## Published saving status and help — December 5, 2026

PR #49 is merged and live from runtime `6985a867153cb8b6091c5c933589bea7bc3fa630`. Accepted PR source `5c0e0cbc7747eafecfaa483b8e9f20b4f0b1e191` passed CI 47463289050; main CI 47464111157 passed 797 Node regressions, 20 tooling checks, all 305 browser cases without flaky results and 22 actual LibreOffice exchanges. Pages 47465090350 promoted exact artifact 15908802139 (50,274,731 bytes), archive SHA-256 `dbba704fa93f67386b55b2940599ac4cf3e731c3a1c83bcb83a44bee126c6d41`. GitHub verified all 56 live shell/worker URLs and cache `60e929cfcd696138`.

File now displays the editor’s live saving, failed and saved status instead of unconditional saved claims. Status updates preserve search and focus and provide a Saving details link. Help uses current File destinations and treats Ctrl/Cmd+S as an optional explicit flush, not a required Home button. A five-profile browser storage-unavailable case verifies the warning and retained typed content. Saving writers, error precedence, recovery and backup behavior are unchanged.

This follow-up is complete. The icon redesign remains separate; native-format limits remain explicit. Preserve originals, storage/database/session/backup identifiers, fonts, mobile safe areas and hosting identities. Work solo with GitHub-owned verification, no background watcher and no Windows recovery task. See [release evidence](RELEASE_2026_12_05_SAVING_STATUS.md) and [interface guide](UI_WORKSPACE_CLEANUP.md#saving-status-and-help-continuation).

## Published output and backup navigation — December 5, 2026

PR #48 is merged and live from runtime `0cbcb252694313915e89d6aeec4f2a8b80148891`. Accepted PR source `e646cdb77af03e232aa73b2af2e2779637709334` passed CI 47458836760; main CI 47459782985 passed 796 Node regressions, 20 tooling checks, all 300 browser cases without flaky results and 22 actual LibreOffice exchanges. Pages 47460768693 promoted exact artifact 15906188122 (50,274,299 bytes), archive SHA-256 `4f5363f4b068f4728cb420cdee762c56e089545c93767b18aa5d6ab425c5a8da`. GitHub verified all 56 live shell/worker URLs and cache `96620972e96ed78d`.

File has one Export and print destination for editable exports, page preview/printing and redacted copies. Home’s shortcut navigates there without starting an export. Backups separates backup downloads, recovery/storage and confirmed workspace removal; Device storage is now there rather than Settings. The export dialog uses plain wording and explains automatic saving versus a separate downloaded copy. Export, storage, backup and removal implementations are unchanged.

This follow-up is complete. The icon redesign remains separate; native-format limits remain explicit. Preserve originals, storage/database/session/backup identifiers, fonts, mobile safe areas and hosting identities. Work solo with GitHub-owned verification, no background watcher and no Windows recovery task. See [release evidence](RELEASE_2026_12_05_BACKSTAGE_OUTPUT.md) and [interface guide](UI_WORKSPACE_CLEANUP.md#output-and-backup-navigation-continuation).

## Published template library — December 5, 2026

PR #47 is merged and live from runtime `681a9b4a3cb2351e88ea0218f7165994e89b273c`. Accepted PR source `7c8f7c8a5a0f438e0974cdfcf8d2f3fe244e3726` passed CI 47452732275; main CI 47453910177 passed 794 Node regressions, 20 tooling checks, all 295 browser cases without flaky results and 22 actual LibreOffice exchanges. Pages 47455085112 promoted exact artifact 15903608597 (50,273,927 bytes), archive SHA-256 `d24a0308883b1cd48c3a390c1d310580f23767fce3ac637d5fb790746526e008`. GitHub verified all 56 live shell/worker URLs and cache `5ba9a42b9b579933`.

File → Templates now lists saved templates directly rather than repeating Home. It shares create, rename and delete controls with New document and has a direct Save current document as template action. Rename preserves content/layout, supports Escape cancellation and restores keyboard focus. Template callbacks check their workspace and record identity; reuse clones the template. Existing autosave, recovery and backup representations remain unchanged.

This follow-up is complete. The icon redesign remains separate; existing native-format limits remain explicit. Preserve originals, storage/database/session/backup identifiers, fonts, mobile safe areas and hosting identities. Work solo with GitHub-owned verification, no background watcher and no Windows recovery task. See [release evidence](RELEASE_2026_12_05_TEMPLATE_LIBRARY.md) and [interface guide](UI_WORKSPACE_CLEANUP.md#template-library-continuation).

## Published workspace interface cleanup — December 4, 2026

PR #46 is merged and live from runtime `1a936ca8d139d8005ba4a7af5b43cfeb4e56d005`. Accepted PR source `8925a40d837b146c9d9ae6163bef8e6891d63519` passed CI 47422484438; main CI 47425178446 passed 789 Node regressions, 20 tooling checks, all 295 browser cases without flaky results and 22 actual LibreOffice exchanges. Pages 47427137070 promoted exact artifact 15891105081 (50,272,772 bytes), archive SHA-256 `dc49437e35c141a1773101b287551708cb2dc666919867d979616f7561a715b7`. GitHub verified all 56 live shell/worker URLs and cache `4df4243bcb1c46c9`.

Headers use the existing icon without the wordmark. Plain descriptions replace start-screen slogans, every ribbon action has an icon beside its label, and File has fewer duplicate export/backup controls and manual-save prompts. Browser context menus retain native spelling suggestions. New document exposes saved template creation, reuse and deletion through the existing autosave/backup representation. A retained Firefox safe-area failure showed an 83px opening scroll offset; the repair resets File scroll and focuses without scrolling, with the original assertion unchanged.

The icon redesign remains separate. Browser dictionaries, clipboard permissions, printers and installation depend on the user environment. Existing native-format limits remain in the compatibility inventory. Preserve originals, storage/database/session/backup identifiers, fonts, mobile safe areas and hosting identities. Work solo with GitHub-owned verification, no background watcher and no Windows recovery task. See [release evidence](RELEASE_2026_12_04_WORKSPACE_UI.md) and [interface guide](UI_WORKSPACE_CLEANUP.md).

Development is continuing in the hosted workspace; Windows/DEV repair is deferred. Read the latest AGENTS.md and SECTION_NUMBERING.md status before selecting new roadmap work.

Start with the complete [DEV remote-computer handoff](DEV_HANDOFF.md). It covers the current published runtime, repository state, installation inventory, credentials, architecture, remaining roadmap limits, storage invariants, GitHub-owned verification and release procedure, plus a starter prompt.

Read [AGENTS.md](../AGENTS.md), [GitHub verification](GITHUB_VERIFICATION.md), the newest [roadmap](ROADMAP.md) entries and [compatibility inventory](COMPATIBILITY_INVENTORY.md) before development. Work solo; keep routine builds/tests/browser/Office/live verification in Actions.

The earlier contents of this file described an older release and local verification defaults. They remain in Git history and are superseded by DEV_HANDOFF.md and the November 15 GitHub-owned verification mandate. [CODEX_HANDOFF.md](CODEX_HANDOFF.md) retains the chronological implementation/release record.
