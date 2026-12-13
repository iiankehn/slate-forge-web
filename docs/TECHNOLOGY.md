# Slate Forge technology

Slate Forge is a local-first, static browser application. GitHub Pages serves the public editor over HTTPS. The application has no required account service or cloud document database; its normal document and recovery workflows run in the browser.

## Foundations

| Area | Technology |
| --- | --- |
| Editor | Tiptap and ProseMirror |
| Interface | JavaScript modules, HTML and CSS |
| Word and OpenDocument exchange | Mammoth, docx and project-owned import/export modules |
| PDF | PDF.js, pdf-lib, @cantoo/pdf-lib, fontkit and project-owned editing/form logic |
| OCR | Tesseract.js with packaged language data |
| File processing and safety | DOMPurify, fflate, bounded archive/file validation |
| Local storage | IndexedDB, sessionStorage and localStorage |
| Optional encrypted recovery | Web Crypto with AES-256-GCM |
| Build and deployment | Node.js 24, npm, esbuild, GitHub Actions and GitHub Pages |
| Automated verification | Node test runner, Playwright, axe, jsdom, fake-indexeddb and LibreOffice Writer exchange checks |

The exact dependency set and versions are recorded in [package.json](../package.json) and [package-lock.json](../package-lock.json). The build bundles the app's dependencies and generates its third-party notices and versioned service worker.

## Repository layout

| Path | Purpose |
| --- | --- |
| [app.mjs](../app.mjs) | Application entry point and integration |
| [src/](../src/) | Editor, storage, import/export, PDF/OCR, design and interface modules |
| [dist/](../dist/) | Static application shell and build output |
| [assets/](../assets/) | Project assets |
| [scripts/](../scripts/) | Build, verification and publication tooling |
| [test/](../test/) | Automated regression tests and compatibility fixtures |
| [e2e/](../e2e/) | Browser workflow tests |
| [.github/workflows/](../.github/workflows/) | GitHub verification and Pages publication |
| [docs/](./) | Product documentation, development handoff and release evidence |

## Local storage and privacy

Ordinary documents, history, trash and associated workspace data save to browser-profile storage. Session continuity and revision checks help preserve work when tabs close or reopen. Workspace identity is a local record identifier; it is not an account or authentication mechanism.

Optional encrypted recovery keeps an encrypted copy in IndexedDB. The recovery code is not stored automatically and cannot be reset by a server because no recovery account exists. Independent backups are available; browser storage should not be treated as a backup service.

The service worker caches application-shell resources and prepared optional tools. It does not introduce a document-sync backend. Keep the deployment origin and existing storage/backup identifiers stable: changing them can strand saved work.

## Document exchange

The editor preserves its own editable document model and uses format-specific import/export implementations. Supported file capabilities are intentionally bounded. Sanitize foreign content, validate file archives and formats, preserve original data where appropriate, and never replace a documented refusal with a silently lossy result.

The [compatibility inventory](COMPATIBILITY_INVENTORY.md) and [GA support matrix](GA_SUPPORT_MATRIX.md) define current supported workflows. [Settings and interface ownership](SETTINGS.md) records the boundary between app preferences, document actions and editing controls.

## Development and verification

Use Node.js 24 (see [.nvmrc](../.nvmrc)) and the committed npm lockfile. The project provides these commands:

```sh
npm ci
npm run build
npm test
npm run check:dist
npm run test:browser
```

Serve the built `dist/` directory over HTTPS for representative offline and recovery behavior. Routine repeatable verification is owned by GitHub Actions; consult the [current development handoff](DEV_HANDOFF.md), [repository instructions](../AGENTS.md), and [GitHub verification guide](GITHUB_VERIFICATION.md) before starting development or changing release policy.

The public Pages deploy promotes a verified main-source artifact and checks the deployed bytes and worker cache against it. See the [release pipeline](RELEASE_PIPELINE.md) and [build identifiers](BUILD_IDENTIFIERS.md) for current provenance rules and [release history](https://github.com/iiankehn/slate-forge-web/releases) for published evidence.

## Licensing and third-party components

Project-owned software uses the [ISC License](../LICENSE.md). The build puts the exact project notice and third-party texts in the [published notices](https://slate-web.iiankehn.com/THIRD-PARTY-NOTICES.txt), also accessible from Open-source licenses in the app. See the [distribution audit](LICENSE_DISCLOSURE.md) for provenance and limits.
