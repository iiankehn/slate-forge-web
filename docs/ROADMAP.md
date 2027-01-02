# Slate Forge roadmap

Matrix-scoped Web GA is complete. The next target is a coordinated Web and self-hosted Server launch in Q1 2027. This is a target, not a commitment to ship before the quality gates are met. The existing public Web release remains supported; Server development is not a release announcement.

This roadmap records planned work and acceptance criteria, not claims that every feature or check has been completed. See [project status](PROJECT_STATUS.md), [development handoff](DEV_HANDOFF.md), [verification](GITHUB_VERIFICATION.md), and the [support matrix](GA_SUPPORT_MATRIX.md) for current evidence.

## Release priorities

1. Complete the Server feature scope, defensive security review, dependency and deployment assurance, and failure-recovery validation.
2. Audit the released Web application independently, including shared editor and file-processing paths. Address verified issues and retest before release.
3. Provide optional Web-to-Server integration for users who want to connect to their own instance; preserve account-free, local-first and offline Web use.
4. Refine the existing shared editor interface, then validate feature parity, accessibility and practical device workflows across Web and Server.
5. Release only after the agreed feature, security, regression and recovery gates are satisfied. Record what was tested, what remains unverified, and the exact source and artifact. No calendar deadline overrides these requirements.

## Server and optional Web connection

- Keep the existing shared editor intact, using the same code, assets, UI, themes and feature behavior in both editions. Server extends the product with identity, storage, access management and administration, not a separate restyled editor or a premium editing tier.
- Serve the complete editor from the self-hosted instance. Sign-in opens the editor; administration is available through Backstage based on account permissions. Use least privilege, gated administrative actions and enforced authentication; passkeys are the preferred sign-in method wherever supported, with a secure password and MFA fallback. Support enrollment and recovery without bypassing authorization. Do not depend on Apple or Google sign-in.
- Retain portable Docker Compose deployment, private and public HTTPS choices, operator-controlled updates and recoverable configuration/data. Keep documents and acknowledged saves intact across updates, interrupted connections and recovery; validate restores, not merely backup existence. Document tested platform boundaries.
- An optional Web connection must direct authentication to the user's own Server instance, not require a centrally hosted account or relay. Account-free Web continues to work as before. Preserve server-enforced access policy, data isolation, export rules, exclusive document access and secure synchronization. One connected server user at a time; explicitly disconnect before switching accounts. Provide practical connectivity guidance for private networks, including users behind carrier-grade NAT. Private deployments must not require public Internet exposure. Verify direct access to the instance and optional inline access from public Web separately: browser local-network permission, CORS, credential boundaries and passkey relying-party origin must all be respected. Test permitted and denied local access as well as public HTTPS; where inline access is unavailable, allow the user to open the instance itself without weakening security. Do not claim inline parity based only on a successful direct instance login.

## Final interface refinement

This is a polish pass, not a redesign. Preserve the Ribbon, File/Backstage, Settings, Essentials and Expanded modes, Slate branding, personalization, and the established design system. No traditional menu bar or menu-first redesign. Take inspiration from Word for familiarity and Google Docs for concise, document-centered interactions; translate principles rather than copy another product's interface.

### Command surfaces

- Inventory all commands moved out of dialogs, including Find and Replace, and inspect other interrupted or awkward workflows. For lightweight controls, use a floating, nonmodal command bar sized to its content with comfortable padding, consistent spacing and visual styling. Avoid full-width strips and avoid pushing the page down or covering focused content. Constrain to available viewport width and wrap or adapt controls on a phone; keep touch targets, keyboard operation, safe areas and focus restoration usable.
- Simple commands should apply directly; keep contextual options close to the content or relevant command. Use a coherent side panel for substantive review/navigation where useful, and reserve dialogs for meaningful confirmation or multi-step decisions. No gratuitous prompts or duplicate controls.
- Every user-facing action has a clearly labeled entry point; Command Search is a shortcut, never the sole route. Essentials focuses on everyday tasks and Expanded exposes specialist tools. Do not sacrifice discoverability just to make the ribbon smaller.
- Backstage owns file, document, template and authorized Server management actions. Settings owns persistent app-wide preferences. Ribbon and contextual surfaces own editing; the status bar reports save state, word count and zoom. Retain the existing full editor for template editing and all supported editing paths.
- Preserve responsive File placement before Home, native touch selection and the hybrid contextual interaction, existing theme choices and custom colors, high-contrast/color-vision options, accessible focus and Read Aloud.

### Verification

Walk through the full editor on desktop, tablet and phone, not just individual screenshots. Check narrow viewports, touch and keyboard input, focus order, Escape and focus return, accessible labels, text and control contrast, reduced motion, content reflow, zoom and theme variation. Compare visual and functional behavior between Web and Server, including save, template, import/export and redaction workflows. Preserve local storage and migration compatibility and existing support/refusal boundaries. Use change-aware verification; do not claim physical-device or assistive-technology coverage based on emulation alone.

Reference material: [Word simplified ribbon](https://support.microsoft.com/en-gb/word/using-the-simplified-ribbon-in-word-for-the-web), [Word Find](https://support.microsoft.com/en-us/word/find-text-in-a-document), [Word modern comments](https://support.microsoft.com/en-us/word/using-modern-comments-in-word), [Google Docs UI refinement](https://workspaceupdates.googleblog.com/2023/03/refreshed-ui-google-drive-docs-sheets-slides.html), [Google Docs Find and Replace](https://support.google.com/docs/answer/62754?hl=en), [WCAG reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow), and [focus not obscured](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum). These support design research; they are not specifications to copy.

## Security and release assurance

Require an independent defensive review of both products and documented remediation/revalidation using authorized source, isolated synthetic fixtures and representative test deployments. Cover identity, sessions and permissions where applicable; data isolation and local storage; document parsing, rendering, sharing/export and redaction; service workers, persistence, dependency/build/runtime supply chain, HTTPS and deployment configuration; resource limits, interruption, backups, restores, updates and rollback. Preserve user data and verify acknowledged work survives recovery. Security review reduces risk but cannot guarantee the absence of all undiscovered vulnerabilities. Handle sensitive findings privately until appropriately resolved.

## Deferred compatibility

The [compatibility inventory](COMPATIBILITY_INVENTORY.md) and feature documents hold the exact supported and refused cases. These areas are available for explicitly requested work:

- Sequential DOCX export remains refused. Actual Writer removed the tested column balancing flag. Keep the failed control and do not infer sequential flow from its absence. [Word section flow](WORD_SECTION_FLOW.md)
- Word continuous nested tables and pictures have bounded coverage for the tested grids, merge placements and inline PNG/JPEG representations. Consult the explicit limits for final-row/mixed spans, custom sizing or broader nested layouts, floating objects and wrapping. [Tables and layout](CONTINUOUS_WORD_LAYOUT.md) · [Pictures](CONTINUOUS_NESTED_WORD_PICTURES.md)
- Page furniture, numbering and geometry support the documented cases, including simple cover suppression and identical running headers in DOCX and ODT. Distinct first/even content, arbitrary master chains, custom paper and asymmetric or out-of-range margins remain limited. [First-page numbering](FIRST_PAGE_NUMBERING.md)
- Native ODT history supports bounded replacements in flat lists and ordinary table cells alongside prior cases. Broader row, object, nested and unanchored revisions and missing prior formatting remain limited. App-retained review carries a separate set of guarantees. [Container revisions](ODT_CONTAINER_REVISIONS.md) · [Retained review](ODT_RETAINED_REVIEW.md)
- Broader gradients, compositing, rich or skewed text, nonrigid geometry, custom borders, additional picture formats and effects retain their explicit native limits. [Compatibility inventory](COMPATIBILITY_INVENTORY.md)

The [prior roadmap](https://github.com/iiankehn/slate-forge-web/blob/24da613398bccee2d89e44ea3e58290681a9e65f/docs/ROADMAP.md) and [historical batch index](RELEASE_BATCH.md) retain earlier plans and completion checklists.
