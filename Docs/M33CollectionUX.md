# M3.3 — Collection and deck editing

The collection continues to use the local pinned XMage catalog and exact `xmage:set:collector` identities. No remote art provider or new external catalog request is enabled. Existing deck IDs, revisions, inventory, local images and appearance preferences are preserved.

## Player workflow

- Search updates after a 200 ms typing pause; Enter and Search remain available. Obsolete requests are aborted and older results cannot replace the current search.
- Filter by color, type, set, rarity and minimum/maximum mana value. Choose card names or all printings. Sort by name, mana value, set, rarity or simulated count in either direction. Pages contain 36, 72 or 144 entries; compact list view avoids thumbnail artwork loads.
- Browse preferences use a new bounded `mtgo-library-browse-v1` record. They do not overwrite deck drafts, playmats or earlier application preferences.
- Inspection appears at the top of the independently scrolling deck panel, with exact printing identity, rules, face selection and local artwork credits. **Browse all printings** clears conflicting filters and searches the selected name. Choosing a name representative is not silently substituted for a saved printing.
- Deckbuilder keeps editing controls available. Collection can expand the selected deck editor. Add exact printings with the existing Main/Side/Commander buttons, or drag a currently displayed printing into a deck section. Click buttons remain the keyboard-compatible alternative. Unknown or retired drag data does not create entries.
- `Ctrl+F` focuses card search; `Ctrl+S` saves explicit deck edits; Escape closes inspection. Quantities, main/side and special roles retain explicit controls. Existing optimistic revisions and recoverable unsaved drafts are preserved.

## Availability, inventory and legality

**Engine definition available** means the pinned engine contains that printing/class. It is not ownership or every-card certification. **Simulated local inventory** means the preserved sample counts in the local database. No official account or owned-card inventory is connected. The UI labels these counts as simulated; zero simulated copies does not prevent use of an engine-supported card.

The pinned catalog does not supply individual format legality (`legalities` is empty). Inspection says so explicitly. XMage validates the complete deck at match creation, including format restrictions and special roles. The client does not derive ban lists, commander eligibility or card legality from names. Unsupported cards/printings and malformed deck input retain the existing detailed import/native validation errors. Import/export supports qualified printings and separate deck regions; active matches are unaffected by editing saved lists.

## Scope and validation

Parameterized SQLite filtering, transactional count/page reads, FTS search and stable identities remain. Mana bounds reject non-finite/out-of-range values. Sorting is selected from a fixed SQL mapping. New tests cover filtered/deduplicated ordering, quantity semantics, invalid ranges, persisted preference bounds, debounced request count, stale results and offered-printing drag/drop. Five final-artifact desktop workflows passed, including 36 Lightning Bolt printings, actual HTML drag/drop, Ctrl+S, export and cold restart. Compact rows measured 86 px; the inspector remained about 363 px high; one search-to-response sample was 41 ms. Screenshot review exposed an earlier collapsed inspector despite a passing position-only assertion. The corrected content sizing and height assertion now establish readability. [Gameplay validation](M33GameplayValidation.md) records the scope and screenshots; the timing sample is not a general performance claim.

This remains paginated browsing rather than an unbounded virtual collection. There is no official ownership synchronization, live legality update, external artwork download or human usability certification. Per-card legality badges should wait for an authoritative permitted data source rather than invented metadata.
