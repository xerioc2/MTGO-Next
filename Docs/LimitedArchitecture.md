# Limited event architecture

The application keeps event state separate from game snapshots. A Sealed pool exists before any native game ID; it must not be represented as an invented game or a constructed replay.

```mermaid
flowchart LR
    Editor[Angular event and pool editor] --> API[Protected .NET event provider]
    API --> Bridge[Authenticated local JSON bridge]
    Bridge --> Event[Native XMage tournament]
    Event --> Pool[Human-only construction view]
    Event --> Matches[Native tournament submatches]
    Matches --> Battlefield[Existing immutable battlefield snapshots]
    Pool --> Editor
    Battlefield --> UI[Existing Angular DOM battlefield]
```

## Boundaries

`ILimitedEventProvider` exposes `ReadEventAsync` and `ControlEventAsync`. Domain records describe configurations, private pool printings, allocations, native standings and round games. No native Java class, serialized object, server administration handle or native restore credential crosses into these contracts.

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

`START_TOURNAMENT` establishes the root/player binding. `CONSTRUCT` provides only that SDK user's pool. Native `DeckView` uses simple instance views, so printing metadata is resolved locally from those received set/collector identities. Public standings contain names, points, states and results; opponent decks, packs, hands and library identities are not copied. Battlefield views continue to expose only authorized human hand identities and public native objects.

`START_GAME` must bind the known parent tournament and human player before replacing the current match subtable. Each round can have a new subtable and game-history sequence. The .NET/frontend lineage checks preserve normal per-match checks and separately recognize the same verified native event/start/player across rounds. They do not accept another event, another actor or an unrelated restored session.

Original pool quantities remain conserved across construction and sideboarding. Freely added basic lands are tracked separately, including when native printing IDs coincide with generated basics. Game rules and all deck legality beyond authorized transfer remain native. The editor's mana curve/color counts are presentation statistics, not predictions of playable cards or legal actions.

## Lifecycle

Native callbacks drive construction and sideboarding; native game callbacks drive battlefield state. Read-only tournament polling supplies public round/standing/end-time views. The event state distinguishes starting, constructing, waiting for a native round, playing, sideboarding, finished, failed and acknowledged termination. No local pairing, scoring or winner algorithm is present.

The human explicitly edits, saves and submits each deck. Native computers construct and play their own seats. External repository QA may click human controls; no QA strategy is packaged or run by Player Mode. Unsupported decisions pause; an unobserved callback is not promoted by a synthetic injection.

## Persistence and restoration

Pool edits are event-scoped. The editor's local draft key binds event, player, original pool fingerprint, construction phase and decision table. It restores choices for review without automatically submitting them. Explicit Save also stores the proposal in bridge state and the existing owner-bound encrypted recovery vault. Constructed library records and purchased/sample inventory are unchanged.

Bridge-only restoration first verifies the original engine/version/room and root seat, restores the native SDK identity, then verifies table ownership and current native callbacks. The protected pool record is a reference for that living event, never a replacement engine or a portable tournament save. No booster regeneration, reshuffle, result reconstruction or action replay occurs. Cached data alone is not exposed as a newly authorized live pool. Native construction/sideboard callbacks and owned game startup establish authority again.

| Failure or return | Policy |
| --- | --- |
| Navigate away/back | Keep the event component and native context; no submit on navigation |
| WebView reload | Re-read the living bridge/event and review scoped saved edits |
| Bridge-only restart | Reattach to the verified living native event; fresh decisions, no replay; only tested phases are claimed |
| .NET process failure under current desktop supervisor | Fail closed; this supervisor does not independently restart the API and re-pair the UI |
| Normal app closure or engine restart | Owned engine stops; active event cannot be resumed from a saved pool |

Executed restoration claims and failed attempts belong in [SealedValidation](SealedValidation.md). Native match sideboarding retains its own server deadline and native auto-completion/submission at expiry; the editor currently shows the reported time rather than a countdown. Initial construction uses the documented zero-time correction. Public redistribution, clean-VM/signing and human-usability acceptance remain separate release work.
