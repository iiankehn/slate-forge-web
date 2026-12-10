# Legacy backup restore atomicity

## Confirmed in-scope defect

GA runtime `2726fd5abc4e084a0d7d99f4ad40fb9818a82071` assigns imported legacy JSON snippets to the live workspace before validating imported templates. A version-1 backup with valid documents/snippets and a malformed template (for example, `content: null`) throws from `importDoc` after that assignment. Import reports failure, but continuing to write saves the rejected backup's snippets. This is a reachable restore/data-integrity defect within the agreed support matrix, not a new compatibility feature or hypothetical detached callback.

## Repair

Prepare documents, trash, snippets and templates in local arrays before changing any live workspace collection. Only after every record validates does the existing merge execute. Legacy format/version, storage identifiers, merge limits, fresh document IDs, template layout/content and successful restore behavior remain unchanged. ZIP/encrypted backup representations, fonts, hosting identities and mobile behavior are unchanged.

A five-profile browser regression restores a valid baseline, attempts the malformed legacy backup, continues writing, waits for autosave and reloads. It checks that rejected snippets/templates/documents never appear, existing originals remain intact and the active writing remains available. A subsequent valid restore must merge its documents/snippets/templates and survive reload. Existing backup/recovery/native-format coverage remains required.

GitHub verification and publication are pending. No local suite/build/browser/Office probe ran. The GA support matrix remains the only scope; this is maintenance of supported restoration.
