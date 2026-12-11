# Review-aware table of contents

The live reference index used raw heading `textContent`, so a tracked replacement displayed both deleted and current wording in generated table-of-contents entries. Outline and other reading tools already use current text. A duplicate/stale caption is reachable by importing a supported reviewed heading and inserting or reopening a table of contents.

Reference titles now use the shared current-body extractor before the existing 240-character limit and empty-title fallback. Original heading text, marks and review history stay intact; heading positions, reference numbers and native support boundaries are unchanged.

The Node regression checks paired Unicode heading revisions, an all-deleted title, live cache refresh, Reject and undo. The five-profile browser journey imports a reviewed contents document, saves/reloads, navigates to the original heading position, rejects/undoes the replacement and checks an actual downloaded HTML copy while preserving removed wording in the source heading.

No matrix, format/schema, capacity, dependency, font, origin, icon or mobile expansion. PR/main and exact-artifact Pages/live verification are pending.
