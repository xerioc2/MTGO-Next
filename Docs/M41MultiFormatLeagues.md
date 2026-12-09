# M4.1 multi-format leagues

One private league coordinator supports Standard, Pioneer, Modern, Legacy, Vintage and Pauper. Angular DOM, the local .NET API, authenticated TLS gateway, isolated Java bridge and XMage remain in place. Tournament format availability is a separate gate. Selection in the league form is not every-card or current paper-legality certification; see [executed validation](M41LeagueValidation.md).

`LeagueService` handles account membership, course matching and cosmetic community records. `ICompetitionEngine` supplies native validation, match creation, two-seat authoritative results and acknowledged closure. `CompetitionTool` selects only the six installed `mage.deck` validators and uses native `Deck.load` with exact saved printings. There is no separate implementation per format and no client rules engine.

## Player workflow

Open **Leagues**, filter formats/seasons, create a private league or join its invitation, select an owned saved deck, and choose **Validate deck & start course**. The installed validator checks the selected league format even if the saved library label differs. An invalid list returns its native explanation without enrolling. Find Match requires explicit queue consent; both independently authenticated accounts must accept the fresh assignment. Play uses the existing manual battlefield, priority, targeting, mana, combat and sideboarding controls.

A course accepts five played best-of-three matches, regardless of wins. Each account may have one active course across the host. Enrollment deep-copies the exact deck ID, saved revision, native printings, quantities and roles. Library edits affect future courses only. Native sideboarding is temporary within a match; subsequent matches use the original locked submission. Only the owning account sees its saved-deck ID/revision; no opponent lists or hidden hands enter league/profile DTOs.

## Identity and migration

The existing `LeagueRecord.Id` stays the season-record selector used by legacy command `LeagueId` fields, receipts and native table bindings. `SeasonId` remains the existing distinct season UUID. M4.1 adds a stable logical `LeagueId`, `SeasonNumber` and optional predecessor selector. Legacy rows use their existing selector as the logical league ID; no old IDs or native claims are replaced. Each successor receives new selector/season UUIDs and retains the logical ID, name, format and organizer. Domain DTOs expose both identities; directory entries and `PlayerSeasonRecord.Id` identify the selectable season.

Existing account, profile, lobby, competition, deck, inventory and presentation storage remains in place. Additive registry fields default safely. Historical unversioned M4.0 validation is explicitly labeled and grandfathered only while its four exact shipped legality binaries and recorded Dec 8 native effective-set fingerprint still match. That attribution is not a new validation claim. [Upgrade evidence](M41LeagueValidation.md) covers a copied genuine M4.0 registry; the owner's source data is read only.

## Legality policy

New seasons and courses retain an installed legality stamp: SHA-256 identities for native core/common/sets/constructed-validator jars plus the six validators' sorted effective set lists. XMage's public `Constructed.getSetCodes()` supplies those lists. The pinned Standard implementation uses a calendar; the helper refreshes on the native host's local date boundary. No release-date, rotation or banned-list logic is duplicated in .NET.

Any changed binary or effective list pauses new enrollment, queueing and match starts for older stamps. Already-started native matches can finish. The organizer explicitly closes/archives the old season, resolves interruptions, and creates a new season; a player may withdraw an unassigned paused course. Saved decks and played results are never silently altered or retroactively revalidated. The stamp is conservative across all six validators: a change in one effective list also pauses other seasons using the previous global stamp. A same-process replacement of runtime files is unsupported; portable upgrades require normal shutdown/relaunch. Native table admission still enforces its own exact deck legality.

## Records and views

Format/status filters, the linked-season selector and three leaderboard views operate on authorized normalized records. Profiles show scoped career trophies, format records, course/season attribution, native match history, archived finishes/champions and casual badges. Revoked trophies remain visible as revoked and do not count in totals. Optional private profile details stay private; required league member standings remain visible. Other viewers' totals cover only shared private seasons, not undisclosed communities.

See [season lifecycle](M41SeasonLifecycle.md), [competitive integrity](M41CompetitiveIntegrity.md), [M4.0 architecture](M40LeagueArchitecture.md) and [validation](M41LeagueValidation.md).
