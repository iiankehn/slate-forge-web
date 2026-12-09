# Workspace interface cleanup

The requested UI scope and its bounded audit are closed as of December 9, 2026. The [acceptance review](UI_ACCEPTANCE_REVIEW.md) maps original requests to current implementation and evidence; it establishes no additional blocking defect. Further UI work requires a concrete reachable failure, rather than hypothetical hardening or missing coverage alone. Earlier continuation sections below are historical release records.

Published through PR #46 on December 4, 2026. [Release evidence](RELEASE_2026_12_04_WORKSPACE_UI.md) records passing PR/main verification and exact-artifact Pages publication. The existing icon is retained. The user cancelled the icon redesign on December 6, 2026; it is no longer pending work.

The interface uses the symbol without the wordmark in the header and File sidebar. Start screens, onboarding, template descriptions and editor placeholder use direct descriptions instead of slogans. Ribbon commands have consistent SVG icons alongside their text labels, including accessible names. File keeps document export, printing, PDF redaction and workspace backups separate; duplicate export/backup shortcuts and the prominent manual Save buttons are removed.

Writing already saves automatically through the device writer, tab cache and recovery scheduler. This change preserves those paths, failure notifications and Ctrl/Cmd+S for an explicit flush. Backups remain independent copies for transfer and recovery. Storage identifiers, database versions, backup envelopes, fonts, origins and safe areas are unchanged.

New document now lists built-in and saved templates, with a named template save action and deletion. Saving snapshots the current content and layout; creating a document clones the template so changes cannot mutate it. Existing templates and workspace backups retain their previous representation and twenty-template limit. The old Writing tools template controls open this same manager.

The editor no longer replaces right-click or keyboard context menus. Browser spelling dictionaries, suggestions and normal editing commands remain available through the native menu. Language and spelling preferences still apply to the editor. Web JavaScript cannot inspect the browser's dictionary or native suggestion list; automated evidence checks that the event is not cancelled and spelling/language remain enabled, rather than claiming a dictionary is installed on every computer.

## Ribbon audit

The six ribbon tabs retain their command routes. Clipboard routes use the scoped clipboard service with denial and stale-selection guards; formatting uses editor transactions; dialog commands use their existing handler buttons; nested section/comment/compare/design actions open their owning dialog before invoking its child control. Page navigation remains capability-gated, while installation opens platform-specific instructions when no browser install prompt is available. Source review found command paths for every ribbon action. GitHub passed all 295 browser cases, including key dialog routes, clipboard/selection guards and page navigation. This evidence does not prove OS clipboard, printer or installation support in every user environment.

Regression additions cover icon/label coverage, native context-menu ownership, template creation/reuse/deletion, unchanged originals and automatic reload persistence. Existing five-profile browser, clipboard, storage, backup, mobile and Office checks remain required. No local test/build/browser suite is run under the GitHub-owned verification policy.

## Template library continuation

Published through PR #47 on December 5, 2026. See [release evidence](RELEASE_2026_12_05_TEMPLATE_LIBRARY.md).

The follow-up branch makes File → Templates a saved-template library rather than another Home page. The library and New document share the same list renderer, including create, rename and delete actions. A separate Save current document as template action focuses the template name field. Rename changes only the title in the existing `{title, content, layout}` record, uses automatic saving, and can be cancelled with Escape without closing File. Template commands are bound to their opening workspace and record identity. Creating a document still clones its template. No database identifiers, backup envelopes or font defaults change.

This continuation passed separate PR/main verification and exact-artifact Pages publication. Regression coverage includes inert template names, rename/cancel focus behavior, rejected edits, final-item deletion focus, distinct Templates content and five-profile rename/reload/reuse across File and New document. Existing backup regressions retain legacy template records.

## Output and backup navigation continuation

Published through PR #48 on December 5, 2026. See [release evidence](RELEASE_2026_12_05_BACKSTAGE_OUTPUT.md).

The next follow-up gives File one Export and print destination for editable exports, page preview/printing and PDF/editable redaction. Home’s shortcut opens that destination without starting an export. The export dialog uses a plain title and distinguishes automatic browser saving from downloading a separate copy. Backups groups workspace backup files separately from recovery/storage and the existing confirmed End session action. Device storage moves from Settings to Backups. Internal action/page identifiers and all export/storage behavior remain unchanged.

This continuation passed separate PR/main checks and exact-artifact Pages verification. Tests cover destination-only navigation, unique output actions, backup/removal separation, unchanged dispatch routes, and preserving the current document while opening output and storage dialogs. Existing real download, redaction, backup, mobile and Office regressions remain required.

## Saving status and help continuation

Published through PR #49 on December 5, 2026. See [release evidence](RELEASE_2026_12_05_SAVING_STATUS.md).

File now reads the editor’s live workspace save state instead of displaying unconditional saved/automatic-save messages. Its saving notice covers pending writes, failures and completed saves, updates without rerendering search/template controls, and opens App status for details. Recent-document rows say In this workspace rather than promising that every row is already saved. The existing writer, tab cache, recovery scheduler, save warnings and error precedence are unchanged.

The in-app guide and help page use current File destinations and explain automatic saving; Ctrl/Cmd+S remains an optional explicit flush rather than a required Home button. Page-design help also points to the current print destination. This continuation passed separate PR/main verification and exact-artifact Pages publication. Coverage includes live failed/pending/saved notices, inert error text, preserved search/focus, detail routing, and an actual browser storage-unavailable scenario that must keep writing available.

## Ribbon state audit continuation

Published through PR #50 on December 5, 2026. See [release evidence](RELEASE_2026_12_05_RIBBON_STATE.md).

View commands now expose selected states for Continuous/Paged editing, Focus, Fit width and manual 100% zoom. The ribbon refreshes from the current zoom/focus preferences and page-navigation changes instead of waiting for an unrelated edit or tab selection. Previous page and Next page use clearer labels and update after scrolling, jumps and leaving Paged editing. Page navigation notifies only when its current page or total changes. Ribbon activation rechecks current availability to reject a stale enabled command.

This continuation passed separate PR/main verification and exact-artifact Pages publication. Regression coverage checks stale availability, pressed-state updates without replacing focused controls, page-state notifications, and a five-profile mode/zoom/jump/scroll/focus workflow. Document formatting, pagination geometry, exports and saved preference identifiers remain unchanged.

Phone WebKit exposed Escape being skipped after a child editor handler prevented default. Focus Escape now runs before that generic skip, while open dialogs and IME composition retain their own handling. The original five-profile assertion and timeouts remain unchanged; the repaired source passed both PR and main checks.

## Link editing and Review action continuation

Published through PR #51 on December 5, 2026. See [release evidence](RELEASE_2026_12_05_LINK_SELECTION.md).

The Link dialog distinguishes Add a link from Edit link, prefills an existing target, and applies edits/removal to the full link when the caret or selection is within it. The visible label stays intact. Selections spanning unrelated text/links retain their selected range. Remove is disabled when no selected link exists, and Link follows the existing rich-formatting restriction in code blocks. URL validation uses the existing safe-link policy; stale document/workspace/dialog snapshots cannot apply changes to another context.

This continuation passed separate PR/main verification and exact-artifact Pages publication. Tests cover caret/partial/adjacent/mixed link targets, immutable document inspection, code-block availability, and a five-profile add → edit → reject unsafe URL → remove → comment-on-selection workflow. Link representation, native export support, original text, storage identifiers and backup formats remain unchanged.

Primary mouse use of ribbon tabs/commands now preserves the writing selection, while keyboard focus and secondary mouse behavior remain available. Ctrl/Cmd+A follows writing-wide selection even when an editor keymap already prevented default; native fields, dialogs, nested editors and composition remain excluded. Retained browser failures led to these production fixes. The Link scenario now asserts actual editor/native selection and clicks within the link rather than assuming arrow keys placed its caret. Existing label-preservation and document-wide selection assertions and timeouts remain enforced.

## Dialog keyboard continuation

Published through PR #52 on December 5, 2026. See [release evidence](RELEASE_2026_12_05_DIALOG_KEYBOARD.md).

Link addresses and new template names use native forms, so Enter applies their action once. Validation appears beside the field without losing typed input. Remove link and unrelated comment actions cannot submit those forms. Comment add/edit keeps ordinary Enter as a newline and offers a visible Ctrl/Cmd+Enter shortcut; the shortcut ignores composition, repeats, Alt and already-handled keys. Comment mutations and template submission check their current document/dialog context. Escape retains native dialog cancellation and does not apply pending drafts.

This continuation passed separate PR/main verification and exact-artifact Pages publication. Tests cover native submission/click counts, non-submit controls, modifier/IME exclusions, invalid values, keyboard template creation without duplicates, multiline comment add/edit, and Escape cancelling link/comment drafts without changing their stored values or document text. Existing representations, storage/backup formats and mouse workflows remain unchanged.

## Find keyboard continuation

Published through PR #53 on December 5, 2026. See [release evidence](RELEASE_2026_12_05_FIND_KEYBOARD.md).

Find supports Enter for the next match and Shift+Enter for the previous match, wrapping at either end while keeping the query field focused. Escape closes the bar from any of its controls, clears the search and returns to writing. Replacement remains an explicit button action. Visible keyboard guidance and the named search region expose these controls. Composition, repeated keys, modified browser shortcuts and already-handled events are excluded.

This continuation passed separate PR/main verification and exact-artifact Pages publication. New checks cover direction, focus, wraparound, no-match handling, Escape from either field, clearing on reopen and unchanged document text. Search matching, scoped ranges, revision-aware replacements, storage and native-format representations are unchanged.

## Font dialog continuation

Published through PR #54 on December 6, 2026. See [release evidence](RELEASE_2026_12_06_FONT_DIALOG.md).

Font settings uses native Enter submission, with inline size validation that preserves typed input. Sizes from 8 to 72 points, including fractional values, retain existing support. Escape discards the draft. Applying checks the opening editor, immutable document, workspace/document identity and dialog lifetime before reading fields, and uses the captured text range. A changed document requires reopening the dialog. Color changes remain explicit and paragraph direction remains limited to its existing supported paragraphs/headings.

This continuation passed separate PR/main verification and exact-artifact Pages publication. The browser scenario checks invalid input without mutation, Enter submission, Escape cancellation, rejected stale changes, fractional size and explicit paragraph direction through the mouse Apply action. Storage, native-format representations and font defaults are unchanged.

## Alignment and effective size continuation

Published through PR #55 on December 6, 2026. See [release evidence](RELEASE_2026_12_06_ALIGNMENT_SIZE.md).

The paragraph-alignment menu becomes four labelled icon buttons: left, center, right and justified. Their pressed states follow the selection; mouse use preserves the writing range and code blocks retain their existing restriction. The size field reports inherited rendered sizes, explicit fractional sizes and pending typing marks, with Mixed for different selected sizes. Choosing Document size still removes an explicit size. Font defaults and serialized content are unchanged.

This continuation passed separate PR/main verification and exact-artifact Pages publication. New checks cover alignment actions/state, code-block gating, inherited body/heading sizes, fractional/mixed values and typing marks. See [project status and estimates](PROJECT_STATUS.md) for the UI closeout and remaining compatibility families.

## Effective font family continuation

Published through PR #56 on December 6, 2026. See [release evidence](RELEASE_2026_12_06_FONT_FAMILY.md).

The text-font field reports the active inherited or explicit family instead of showing Document font for every unmarked selection. Headings follow their own theme family, and different selected families show Mixed. Pending typing marks are reflected immediately. Document font remains the explicit reset action and removes family overrides without changing document or heading defaults. Safe custom/international names continue through the existing font-name handling.

This continuation passed separate PR/main verification and exact-artifact Pages publication. Unit checks cover mixed/reset transitions, custom/international names, pending marks and computed inheritance. The browser case checks distinct body/heading families, mixed text, explicit application, reset and subsequent typing. Fonts, storage, backup and native-format representations are unchanged. The existing app icon stays; redesign remains cancelled.

## Text color state continuation

Published through PR #57 on December 6, 2026. See [release evidence](RELEASE_2026_12_06_TEXT_COLOR.md).

The ribbon text-color field and underline follow inherited body/heading colors, explicit selections and pending typing colors. Mixed or translucent selections use a striped indicator and an accessible description instead of presenting the previous color as current. Automatic text color removes only explicit color marks, keeping other formatting and inheriting the existing body/heading style. It is disabled without a color override or in code blocks. Font assets, defaults and storage/native-format representations are unchanged.

This continuation passed separate PR/main verification and exact-artifact Pages publication. Added checks cover color normalization, transparency/mixed state, pending marks, computed inheritance, application and reset without clearing bold text. The existing app icon stays; redesign remains cancelled.

## Word count and goal continuation

Published through PR #58 on December 6, 2026. See [release evidence](RELEASE_2026_12_06_WORD_GOAL.md).

Word count uses a plain dialog title. Its goal field supports native Enter submission and inline integer/range validation without losing the draft. Escape cancels the draft; 0 still turns the goal off. Submission checks the opening editor, workspace, document record and dialog lifetime before updating the existing goal metadata. Goal persistence and counting exclusions are unchanged. The Keyboard shortcuts dialog retains its single Command search entry; the searchable command catalog excludes that action to prevent recursive search.

This continuation passed separate PR/main verification and exact-artifact Pages publication. Browser checks cover invalid values, Enter/click submission, automatic reload persistence, Escape cancellation, stale-document rejection, turning off the goal, unchanged writing and the retained shortcut help entry. Existing native-form unit coverage remains required. The app icon stays unchanged.

## Design panel dismissal continuation

Published through PR #59 on December 7, 2026. See [release evidence](RELEASE_2026_12_07_PANEL_DISMISSAL.md).

Escape closes an open design/outline panel and returns focus to the document while preserving the writing selection. The Close design panel button uses the same focus return. Closing does not apply pending page or paragraph fields. Open dialogs retain Escape priority; composing input, repeated/modified keys and already-handled events are excluded, and hidden panels leave Escape available to other controls.

This continuation passed separate PR/main verification and exact-artifact Pages publication. Unit checks cover event ownership and exclusions. Browser checks cover page/paragraph draft cancellation, button/keyboard focus return, retained actual editor/native selection, outline dismissal and a Command search dialog closing before the panel. Saved document/style representations, fonts and the existing app icon are unchanged.

## Design panel Apply protection continuation

Published through PR #60 on December 8, 2026. See [release evidence](RELEASE_2026_12_08_PANEL_APPLY_GUARDS.md).

Paragraph Apply and Clear text formatting use the selection captured when the panel opened. Moving the caret does not retarget a draft. Editing the document requires reopening Paragraph; inline feedback preserves the draft while refusing stale changes. Successful panel actions refresh their snapshot so further adjustments remain available.

Page design checks the opening workspace/document/editor and the page fields it owns. A history restore or another change to those fields requires reopening Page design. Content edits, resize normalization and changes to unrelated settings such as heading color do not invalidate a page draft; unrelated settings remain intact. Closed or replaced panel callbacks are inert. This continuation passed separate PR/main verification and exact-artifact Pages publication. Existing document/layout representations, fonts, storage formats and the app icon remain unchanged.

## Outline keyboard continuation

Published through PR #61 on December 9, 2026. See [release evidence](RELEASE_2026_12_09_OUTLINE_KEYBOARD.md).

Opening Outline focuses its heading search. Up/Down move through matching rows, Home/End move to the first/last row, and Enter jumps from a row or to the first query match. Empty results do not change the writing selection. Escape retains the existing panel dismissal. IME composition, modified keys and handled events keep their own behavior. Heading activation validates the current document and heading; detached rows cannot navigate after edits or document replacement. Writing focus returns synchronously, including when mobile closes the panel. No content or storage representation changes.

Unit coverage and a five-profile browser scenario cover navigation, native caret placement, empty matches, unchanged content and detached rows after edits. Separate PR/main verification and exact-artifact Pages publication passed.

## Go to page validation continuation

Published through PR #62 on December 9, 2026. See [release evidence](RELEASE_2026_12_09_PAGE_ENTRY.md).

Go to page uses native Enter submission with inline whole-number/range errors instead of browser validation popups. The number field is labelled, linked to its error, focused on opening and marked invalid only after a rejected entry; editing clears that state. Submission checks the opening editor, workspace/document record and dialog lifetime. Closed or replaced forms are inert, and a changed document requires reopening. The available range is read from current physical editing pages at submission, so same-document reflow remains supported. Escape cancels without a navigation action. Printed restart labels, document content, layout and storage formats are unchanged.

A browser scenario covers invalid/empty entries, valid Enter, cancellation, detached form submission and switching documents behind the dialog across all five profiles. Existing page-number parsing and page-navigation unit coverage remains required. Separate PR/main verification and exact-artifact Pages publication passed.
