# File Settings and personalization

File → Settings is the canonical Backstage view. Use the category list on a wide screen or the labeled selector on a smaller screen. Escape dismisses Backstage. Close returns to writing. Settings uses the existing local browser profile. There is no account or document migration.

| Surface | Ownership and entry points |
| --- | --- |
| Appearance | Theme, preset or custom accent, display-only dark paper in dark themes default editing view and ribbon mode. Appearance changes update the interface and sample page immediately. Default editing view applies on next launch. |
| Device storage and Encrypted recovery | Capacity, persistent storage permission, manual device save, local workspace switching, recovery setup, unlock and confirmed replacement. Keep code acknowledgement and replacement consent explicit. |
| Offline access, App status and Install app | Prepare or cancel downloads, inspect save and offline state, check updates, use the browser install prompt when offered or show instructions. The connection indicator and Saving details open App status. |
| Keyboard shortcuts and Help & setup | Command reference, guides and intentional replay of setup. The shortcut indicator opens the same reference. |
| Backups | Download ordinary or encrypted backups, open files for restore, review privacy and end the session. Storage and recovery links open Settings. |
| Editor and ribbon | Document layout, formatting, current view, zoom, focus and editing commands. Changing the current view leaves the saved default alone. Command search retains the full command catalog. The selector beside Compact and Collapse uses the same ribbon mode as Appearance. |

## Implementation boundaries

- `src/appearance.mjs` owns the reactive preference model. Reuse its setters and subscription. Keep `document-studio.appearance`, `document-studio.preferences` and `slate-forge.editor-view`. Ribbon mode uses `slate-forge.ribbon-mode` and defaults to Essentials. Compact and collapsed state use `slate-forge.ribbon-preferences`. Failed writes leave a visible warning and allow temporary changes. Theme chrome and screen-only paper stay outside document formatting and export.
- `src/workspace-home.mjs` owns the Backstage dialog, focus and setup completion. `src/workspace-settings.mjs` mounts the category navigation and Appearance. `app.mjs` routes contextual actions and renders device, recovery, status, offline, installation and help panels. Release subscriptions and pending work when leaving a panel.
- `src/app-menus.mjs` separates the complete command catalog from the ribbon. `src/workspace-discovery.mjs` supplies search aliases. Keep contextual links routed to the canonical category instead of duplicating controls.

## Ribbon commands

Essentials keeps the existing formatting toolbar and common commands for writing, inserting, layout, reviewing and navigation. Tools provides command search. Expanded also shows contents, footnotes, sections and columns, comparison, redaction, PDF forms, OCR, drawing, snippets and design templates. Command search includes these commands in both modes. File → Export and print also keeps the redaction routes. The Slate Forge mark is static and File opens Backstage.

## Next bounded batch

Reuse the shared mode and appearance preference model in skippable illustrated first run. Cover writing and templates, design and PDF, local storage, offline use and backups. Follow with live personalization and a Ready step with Start writing and an optional tour. Preserve `slate-forge.onboarding.v1` for existing users. Keep Backstage Home and template cards for the following batch.
