# Slate Forge Web roadmap

Matrix-scoped GA is complete. The January 1, 2027 milestone concerns polish and bounded compatibility. The approved UI refresh and #102 phone correction are complete. Read [project status](PROJECT_STATUS.md) for active scope and [the development handoff](DEV_HANDOFF.md) for release evidence.

## Deferred compatibility

The [compatibility inventory](COMPATIBILITY_INVENTORY.md) and feature documents hold the exact supported and refused cases. These areas are available for explicitly requested work:

- Sequential DOCX export remains refused. Actual Writer removed the tested column balancing flag. Keep the failed control and do not infer sequential flow from its absence. [Word section flow](WORD_SECTION_FLOW.md)
- Word continuous nested tables and pictures have bounded coverage for the tested grids, merge placements and inline PNG/JPEG representations. Consult the explicit limits for final-row/mixed spans, custom sizing or broader nested layouts, floating objects and wrapping. [Tables and layout](CONTINUOUS_WORD_LAYOUT.md) · [Pictures](CONTINUOUS_NESTED_WORD_PICTURES.md)
- Page furniture, numbering and geometry support the documented cases, including simple cover suppression and identical running headers in DOCX and ODT. Distinct first/even content, arbitrary master chains, custom paper and asymmetric or out-of-range margins remain limited. [First-page numbering](FIRST_PAGE_NUMBERING.md)
- Native ODT history supports bounded replacements in flat lists and ordinary table cells alongside prior cases. Broader row, object, nested and unanchored revisions and missing prior formatting remain limited. App-retained review carries a separate set of guarantees. [Container revisions](ODT_CONTAINER_REVISIONS.md) · [Retained review](ODT_RETAINED_REVIEW.md)
- Broader gradients, compositing, rich or skewed text, nonrigid geometry, custom borders, additional picture formats and effects retain their explicit native limits. [Compatibility inventory](COMPATIBILITY_INVENTORY.md)

The [prior roadmap](https://github.com/iiankehn/slate-forge-web/blob/24da613398bccee2d89e44ea3e58290681a9e65f/docs/ROADMAP.md) and [historical batch index](RELEASE_BATCH.md) retain earlier plans and completion checklists.
