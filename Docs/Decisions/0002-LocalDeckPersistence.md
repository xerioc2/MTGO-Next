# ADR 0002: Local deck persistence and bounded catalog browsing

Date: December 2, 2026. Status: Accepted for initial M1 increment.

Keep the offline foundation independent of any account or MTGO installation. The mock catalog now uses 24 real Magic card names, original placeholder artwork and explicitly fictional ownership. Existing IDs remain stable so saved drafts and fixtures retain their references.

Persist the single editable deck as `.local/deck.json`, ignored by source control. The host accepts an optional `--DeckPath` startup argument for isolated testing. Validate before writing; write a temporary sibling file then replace the destination. Publish the in-memory deck only after persistence succeeds. Corrupt saved files fail startup without being overwritten. This supports one backend process and one local draft, not concurrent writers or a multi-deck library. SQLite remains an option when migrations, catalog caching and multiple decks justify it.

Text interchange supports quantity/name lines, a Sideboard heading and SB: prefixes. Unknown cards and inventory excesses fail the whole import without changing the draft. Duplicate entries merge by region. No format legality or printing/version resolution is inferred.

Use 12-card pagination to bound rendered DOM nodes for this small catalog. Combined search/color/type filters and name/quantity sorting operate on the loaded catalog. Pagination is not virtualization: full-scale catalogs need a measured virtual-scroll/query design before claiming M1's large-catalog exit criterion. A synthetic 1,000-card component test checks the DOM bound, not real-browser performance.
