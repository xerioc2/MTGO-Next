# Limited event architecture

The application keeps event and draft state separate from game snapshots. Boosters, picks and construction pools exist before any native game ID; they must not be represented as invented games or constructed replays. M3.1 adds the separate native draft decision provider alongside the M3.0 event/editor provider.

```mermaid
flowchart LR
    Editor[Angular event and pool editor] --> API[Protected .NET event provider]
    API --> Bridge[Authenticated local JSON bridge]
    Bridge --> Event[Native XMage tournament]
    Event --> Draft[Owned native draft session]
    Draft --> Picks[Human-only booster and picks]
    Picks --> Drafter[Angular explicit pick controls]
    Drafter --> API
    Draft --> Pool
    Event --> Pool[Human-only construction view]
    Event --> Matches[Native tournament submatches]
    Matches --> Battlefield[Existing immutable battlefield snapshots]
    Pool --> Editor
    Battlefield --> UI[Existing Angular DOM battlefield]
```

## Boundaries

`ILimitedEventProvider` exposes `ReadEventAsync` and `ControlEventAsync`. Domain records describe configurations, private pool printings, allocations, native standings and round games. No native Java class, serialized object, server administration handle or native restore credential crosses into these contracts.

`IDraftDecisionProvider` exposes immutable `DraftState` snapshots and versioned `DraftPickCommand` receipts through `/api/xmage/draft`. It binds root event/player/draft, native pack/pick, current decision/revision and offered instance UUID. `DraftLane` handles monotonic native tuples, header-only updates, duplicate deadlines, late replies and requested-card observations. Draft transport acknowledgments do not choose cards. Only confirmed player gestures call `sendCardPick`; native timeout outcomes are identified from newly authorized own-pool cards without matching client requests. See [native draft contracts](DraftIntegration.md).

The existing .NET API remains the main backend. `/api/xmage/limited` shares the existing same-origin JSON, strict Host/Origin, paired HttpOnly cookie, query rejection and request-size protections. Its Java `/limited` counterpart requires the private per-launch backend credential, exact loopback Host, no browser Origin, and bounded JSON. Networking stays local. All original gameplay/authentication/serialization protections remain.

An event command binds protocol version, current bridge generation, native tournament/player, native decision table, one-use decision ID/revision and unique command ID. Start uses an unbound new-event context and a whitelisted native product. Allocation commands reference only row IDs already authorized for that event; clients cannot supply arbitrary card names, Java classes, printings or opponent pools. Receipts distinguish queued work from native confirmation/rejection, and uncertain outcomes are never automatically retried.

## Identity and visibility

| Identity | Meaning |
| --- | --- |
| Root table ID | Owned registration/construction/tournament table |
| Tournament ID | Native event and standings subscription |
| Tournament player ID | Human seat; remains stable across its tournament matches |
| Decision table ID | Root table during initial construction; current match subtable during sideboarding |
| Match subtable/game IDs | Actual native tournament match/game; appear only after native startup |
| Pool row ID/fingerprint | Exact authorized printing group and original generated quantities, scoped to event/player |
| Draft ID and pack/pick | Native pod session and native one-based decision position; independent of game IDs |
| Draft instance UUID | One native offered/picked physical card; separate from the opaque catalog/printing group ID |

`START_TOURNAMENT` establishes the root/player binding. `CONSTRUCT` provides only that SDK user's pool. Native `DeckView` uses simple instance views, so printing metadata is resolved locally from those received set/collector identities. Public standings contain names, points, states and results; opponent decks, packs, hands and library identities are not copied. Battlefield views continue to expose only authorized human hand identities and public native objects.

`START_GAME` must bind the known parent tournament and human player before replacing the current match subtable. Each round can have a new subtable and game-history sequence. The .NET/frontend lineage checks preserve normal per-match checks and separately recognize the same verified native event/start/player across rounds. They do not accept another event, another actor or an unrelated restored session.

Original pool quantities remain conserved across construction and sideboarding. Freely added basic lands are tracked separately, including when native printing IDs coincide with generated basics. Game rules and all deck legality beyond authorized transfer remain native. The editor's mana curve/color counts are presentation statistics, not predictions of playable cards or legal actions.

## Lifecycle

Native callbacks drive construction and sideboarding; native game callbacks drive battlefield state. Read-only tournament polling supplies public round/standing/end-time views. The event state distinguishes starting, constructing, waiting for a native round, playing, sideboarding, finished, failed and acknowledged termination. No local pairing, scoring or winner algorithm is present.

The human explicitly edits, saves and submits each deck. Native computers construct and play their own seats. External repository QA may click human controls; no QA strategy is packaged or run by Player Mode. Unsupported decisions pause; an unobserved callback is not promoted by a synthetic injection.

Native draft completion closes pick controls and hands the actual deck to construction. It does not complete a match or tournament. Native Swiss/Elimination controllers retain all pairing, elimination and result logic. Cube uses an installed native definition and the same draft boundary; custom-Cube data remains a designed extension point, not an enabled upload path.

## Persistence and restoration

Pool edits are event-scoped. The editor's local draft key binds event, player, original pool fingerprint, construction phase and decision table. It restores choices for review without automatically submitting them. Explicit Save also stores the proposal in bridge state and the existing owner-bound encrypted recovery vault. Constructed library records and purchased/sample inventory are unchanged.

Separately, `/api/limited-decks` stores local copies in `limited_deck_archives`. `LimitedDeckCopies` rechecks the current event/player/fingerprint and all offered row quantities before making an immutable copy. The copy operation never submits a native deck, modifies a tournament or implies legality. Copies retain exact printings/allocations and can be reviewed/exported after a cold launch. The original `decks` and `inventory` tables are unchanged.

Bridge-only restoration first verifies the original engine/version/room and root seat, restores the native SDK identity, then verifies table ownership and current native callbacks. The protected pool record is a reference for that living event, never a replacement engine or a portable tournament save. No booster regeneration, reshuffle, result reconstruction or action replay occurs. Cached data alone is not exposed as a newly authorized live pool. Native construction/sideboard callbacks and owned game startup establish authority again.

| Failure or return | Policy |
| --- | --- |
| Navigate away/back | Keep the event component and native context; no submit on navigation |
| WebView reload | Re-read the living bridge/event and review scoped saved edits |
| Bridge-only restart | Reattach to the verified living native event; fresh decisions, no replay; only tested phases are claimed |
| Draft reconnect | Use native current-player init/update/booster snapshots and remaining deadline; cached requested IDs never authorize a pack |
| .NET process failure under current desktop supervisor | Fail closed; this supervisor does not independently restart the API and re-pair the UI |
| Normal app closure or engine restart | Owned engine stops; active event cannot be resumed from a saved pool |

Executed restoration claims and failed attempts belong in [DraftValidation](DraftValidation.md) and historical [SealedValidation](SealedValidation.md). The draft's prior displayed deadline can conservatively bound a fresh callback for the same native pick; cached timing never grants authority. Native match sideboarding retains its own server deadline and native auto-completion/submission at expiry; the editor currently shows the reported time rather than a countdown. Initial construction uses the documented zero-time correction. Public redistribution, clean-VM/signing and human-usability acceptance remain separate release work.
