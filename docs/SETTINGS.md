# File Settings and personalization

File → Settings is the canonical Backstage view. Use the category list on a wide screen or the labeled selector on a smaller screen. Escape dismisses Backstage. Close returns to writing. Settings uses the existing local browser profile. There is no account or document migration.

| Surface | Ownership and entry points |
| --- | --- |
| Appearance | Theme, preset or custom accent, display-only dark paper in dark themes, default editing view and ribbon mode. Appearance changes update the interface and sample page immediately. Default editing view applies on next launch. |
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

Command Search is a shortcut. Give every user-facing feature a labeled home in the relevant tab, File page, settings category or contextual surface. Check that path on phone and desktop without using search. Put everyday actions in Essentials and specialist tools in Expanded. Let the ribbon grow when needed to keep actions discoverable.

Essentials keeps the existing formatting toolbar and common commands for writing, inserting, layout, reviewing and navigation. Tools provides command search. Expanded also shows contents, footnotes, sections and columns, comparison, redaction, PDF forms, OCR, drawing, snippets and design templates. Command search includes these commands in both modes. File → Export and print also keeps the redaction routes. The Slate Forge mark is static and File opens Backstage.

## First-run setup

`src/workspace-onboarding.mjs` coordinates Welcome, Personalize and Ready. It uses the shared Appearance controls, preview and preference model. More personalization reveals screen-only dark paper and the default editing view. Initial completion applies the chosen view to the open editor. Replay updates the saved default for the next launch. Skip and Escape dismiss initial setup. In replay they return to the initiating settings control.

`slate-forge.onboarding.v1` still controls completion. Direct launch actions bypass first run. Start writing returns to the editor. Take a quick tour is a separate action on Ready. Help & setup retains the replay entry point.

## Backstage Home and Documents

Home gives direct access to a blank document, file import, up to four recent documents and the built-in and saved template cards. Built-in previews show the source starter text. Recent and saved cards show plain-text excerpts when available. Opening a template creates an independent document. Saved templates can be named, renamed, used and deleted from the established template workflow.

Documents embeds the existing paginated library with search by text, title or tags, scope, sorting and recently deleted. Ctrl or Cmd + F from Home opens Documents and focuses search. Close and Escape return focus to the File or Documents entry point. Export and print, Backups and Settings retain separate destinations. The Settings save notice follows the preference panel so save status changes do not shift the controls. At the narrow portrait breakpoint, File uses a 44-pixel touch target immediately before Home in the tabs row. The ribbon mode, Compact and collapse controls occupy a separate row.

## Acceptance

The focused live review covered Settings, ribbon modes, first run and Backstage. The subsequent #102 repair put File immediately before Home in the same phone portrait row. Iian confirmed the corrected placement on his iPhone. Separate browser coverage is recorded in the [#102 release evidence](RELEASE_2026_12_13_PHONE_FILE.md).

Two minor observations are deferred. The welcome illustration shows specialist commands beside an Essentials badge. The Letter thumbnail joins the sender name and address.

### Personal appearance and ribbon

File → Settings → Appearance pairs Sky with Midnight, Orchid with Dusk, Spring with Evergreen and Graphite light with Charcoal. Bright also offers Sunshine, Lagoon and Guava. High Contrast and Color-vision friendly pairs use fixed accents and remember your personal accent for other themes.

Choose **Main color** to switch to a custom theme, then **Accent color** for highlights. Custom Light and Dark share both choices. The preview shows derived surface shades and contrasting text. Reset either color independently. Document formatting and export remain independent.

Under Customize ribbon, choose a command to pin it at the start of Home in either mode, move a pin up or down, hide a command across the ribbon, or restore its default placement. Reset ribbon layout clears pins and hidden commands without changing mode, density or collapse. File, the formatting toolbar, tabs and command search remain available. The optional browser key `slate-forge.personal-ribbon.v1` stores ordered pins and hidden action IDs. Unknown IDs are ignored.

### Keyboard access and Read Aloud

Use **Skip to document** to move into the editing area. F6 and Shift+F6 move between the document, active ribbon tab and word count when the browser passes those keys through. Within the tabs use Left, Right, Home or End. Escape from a tab returns to writing. The title and word count include current save status as an accessible description. Automatic saves avoid announcing every keystroke. Explicit save feedback and storage alerts remain available.

Choose **Review → Read Aloud**, then Play. Command Search also offers Read Aloud. Select text first to read only that selection, or leave a caret for the document body. This command is independent of screen readers. It requires no Forge toggle or microphone access. Only voices the browser identifies as local are offered. If none are available, playback stays off. There is no network speech fallback.

The reader skips deleted revisions, generated contents, pictures, canvases and notes. It says “Redacted” for a redaction bar. A selection without readable text does not fall back to the full document. Use Pause, Resume or Stop, or close the dialog to stop. Editing, changing documents and ending a session also stop reading.
