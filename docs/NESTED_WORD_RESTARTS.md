# Nested Word page-number restarts

This continues the documented numbering backlog. Direct nested new-page scopes can restart the global page counter at 1–9999 in Word export and measured preview. Hidden pages still count. Parent return restores its geometry, furniture and label style while continuing the child’s counter, without replaying the parent restart. When parent and leading child restart at the same physical boundary, the innermost event wins. Original editor/HTML/backup hierarchy is unchanged; native Word reopens flat current runs.

ODT retains its existing top-level-only restart boundary: this batch does not claim nested ODT restart import/export. Continuous or embedded restarts still refuse. Native review history, sequential Word flow and other existing limits remain. No storage/schema/backup, capacity, font, origin, icon or mobile change.

Three new Node cases cover one-time restart emission, shared-boundary precedence, hidden styled child counters, three sanitized native exchanges, parent continuation, physical preview numbering, original preservation and retained refusals. Existing refusal checks are narrowed to the still-unsupported continuous or ODT cases. The five-profile browser journey requires saved nesting, parent start 49, hidden child restart 7, parent return 8, physical pages 1–3, native download/reopen, saved reload and unchanged stored originals.

A new Office control independently authors raw 1/hidden-restart-7/8 numbering, then nests those imported page runs without changing the events. Source XML and the nested model are retained. Actual Writer resave must preserve three portrait/landscape/portrait pages, native starts absent/7/absent, shown/hidden/shown fields, extracted footer values 1/hidden/8 and strict 144-DPI generated/resaved Word pixel equality. Generated Word is the reference; cross-format pixel equivalence is not claimed. All previous 37 controls remain required.

Implementation is pending PR/main checks and exact-artifact Pages/live verification.
