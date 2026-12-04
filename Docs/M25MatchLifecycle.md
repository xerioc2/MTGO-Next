# M2.5 match lifecycle and contracts

The match lane is optional. Mock snapshots/actions and the earlier isolated real-engine fixtures retain their contracts. Launchers now default to `-Scenario play`; explicit `default` and `m24-*` profiles retain the previous one-game fixtures. A game result is never calculated by Angular, .NET or the bridge.

## Native lifecycle

1. A headless bridge connects two owned anonymous loopback sessions, checks server format/player capabilities and exposes an idle lobby.
2. A versioned start request references a saved deck UUID/revision. .NET resolves it to bounded name/set/collector/quantity/region entries. Java resolves implemented printings and calls `SessionImpl.createTable`, `joinTable` for both seats and `startMatch`.
3. Match options select native Modern validation, London mulligan and two wins. Native `START_GAME` binds the actual table/game/player IDs; the bridge calls `joinGame` and joins only its own game chat. The old chat is left on a subsequent game.
4. Player-specific `GameView` callbacks populate immutable snapshots. Native questions/targets supply keep/mulligan, London bottoming, priority, mana, casting and combat decisions through the existing protocol. No action is derived from a card name/type/cost by the application.
5. `GAME_OVER` records the engine's game message. `END_GAME_INFO` supplies updated player scores and `MatchView`. The ordering matters: `GAME_OVER` can precede the engine's win-count update.
6. A matching native `SIDEBOARD` callback opens an explicit player/table-bound decision. Only that player's `DeckView` is projected. The other practice peer submits its own stored deck; the native computer handles its own choices.
7. The bridge accepts exactly one quantity for each opaque pool row and conserves that printing's main+side total. `submitDeck` and the native validator determine legality. A definite rejection opens a fresh decision and preserves the library. A successful submission waits for native `START_GAME` for Game 2/3.
8. Native `MatchView.endTime/result`, delivered by end-game callback or the authenticated session's finished-match list, establishes completion. The bridge does not sum scores to decide a winner. New-match controls become available on native completion or definite startup failure.

The engine removes finished game controllers in `TableController.endGameAndStartNextGame`. On match end it removes user/table associations and runs `match.cleanUpOnMatchEnd`; it keeps finished table metadata for lobby history. That retained history is not claimed to be a leak-free indefinite match archive. The bridge leaves old game chat on transition and owns bounded callbacks, streams, logs and receipts. Closing its supervisor quits active owned matches, leaves chats, stops both native sessions and enforces a 4.5-second remote-cleanup deadline before terminating only owned processes.

## Normalized application boundary

Domain records in `Matches.cs` contain no XMage/Java types. Application `IMatchLifecycleProvider` exposes:

```csharp
Task<MatchInfo> ReadMatchAsync(CancellationToken cancellationToken);
Task<MatchControlResult> ControlMatchAsync(
    MatchControl control, EngineDeckEntry[] deck,
    CancellationToken cancellationToken);
```

`MatchInfo` includes a public bridge-session ID, monotonic match revision, status, native capability lists, table ID, observed native game-ID history, scores/messages/results, selected saved-deck identity/revision and the player's temporary sideboard rows. `EngineContext.Match` attaches it to immutable game snapshots. It does not contain opponent deck lists or hidden choices. Native session/restore secrets never enter these DTOs.

| Authenticated application route | Purpose |
| --- | --- |
| `GET /api/decks` | Stable saved library decks and active identity |
| `GET /api/decks/{id}` | Saved deck and resolved local catalog labels/printings |
| `POST /api/decks/import` | Atomically create a new deck from a fully resolved list |
| `POST /api/decks/from-draft` | Create a new library copy of the existing editor draft |
| `POST /api/decks/{id}` | Revision-checked save without replacing another deck |
| `GET /api/xmage/match` | Lobby/current match status, including before a game view exists |
| `POST /api/xmage/match` | Explicit start, concede or terminate request |
| Existing `state`, `events`, `commands` | Native per-game state and decisions |

The bridge's authenticated `/match` route is accessible only through the existing local .NET boundary. All application routes retain capability/cookie authentication, Host/Origin/CSRF checks and body/connection bounds. No browser-to-Java connection, serialization object or account transport is exposed.

A match command carries `id`, `protocolVersion`, public `sessionId`, `expectedRevision`, `operation`, saved deck ID/revision, offered opponent kind and table/game/player context for active-game controls. .NET supplies the deck manifest; it does not accept browser-native card objects. Non-start controls require the exact current player/game/table and an active playing state. Concede uses `sendPlayerAction(CONCEDE, ...)`; terminate uses `quitMatch`. The native leave-table API rejects already-started tables, so it is deliberately not presented as a between-game quit command. Whole-session shutdown remains available through the owned supervisor.

The bridge remembers 128 match-control receipts and 256 gameplay receipts. An identical ID/payload returns its original acknowledgment; a changed payload is rejected. Revision and session checks protect requests outside those bounded caches. A queued acknowledgment never claims native acceptance or resolution. Uncertain outcomes disable repeat submission; a 30-second match-control deadline and the existing 15-second decision deadline provide explicit failure states. No code retries a native mutation.

## State integrity across games

Global snapshot sequences continue across games within one bridge generation. A following game must append exactly one game ID in the same table/start history. A new table must be associated with a start intent issued through the current .NET adapter. Unrelated/skipped/regressing changes are rejected. Backend restart can bind the current authenticated bridge afresh from a complete view. Legacy fixture game-change rejection remains intact.

Angular retires earlier session/game generations, clears inspection/choices across game changes and preserves newer match metadata when a delayed snapshot arrives. A new accepted match retires the old game's UI view. Animations never alter or delay authoritative state. During sideboarding, input values are temporary separate signals; submitting them calls the native game-command lane and never the library-save lane.

A fast native view can arrive before the start-request acknowledgment. The UI binds that view to the issued start ID and retains it; a late queued acknowledgment cannot clear it or retire its game. Ordinary interrupted upstream SSE I/O is treated as bridge unavailability/stream completion, without synthesizing state or replaying decisions.

Relevant pinned primary sources: [SessionImpl](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Common/src/main/java/mage/remote/SessionImpl.java), [TableController](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Server/src/main/java/mage/server/TableController.java), [MatchImpl](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage/src/main/java/mage/game/match/MatchImpl.java), and [GameEndView](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Common/src/main/java/mage/view/GameEndView.java). Runtime validation, rather than source inspection alone, establishes the exercised behavior.
