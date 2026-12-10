# M3.9 private tournament architecture

M4.2 extends this coordinator with agreed live best-of-three scores, feature designation and independent consent-aware broadcaster sessions. See [current tournament contracts](M42Tournaments.md), [broadcast architecture](M42Broadcast.md) and [executed validation](M42Validation.md). The original M3.9 evidence below retains its original artifact and public-only scope.

This milestone adds a bounded application coordinator to the M3.7 private-account service. Angular DOM, the local .NET backend, independent native human seats and the pinned XMage rules engine remain in place. It does not implement Magic rules, replace the native match pipeline, run a human strategy in Player Mode or create a public tournament service.

The initial product scope is Modern, 2–4 persistent accounts, best-of-one or best-of-three, Swiss or single elimination. Availability and completed-event evidence are recorded separately in [validation](M39TournamentValidation.md). Other constructed formats and multiplayer/Limited tournaments remain unavailable here; the existing offline Limited workflows are separate.

## Verified native contracts

Inspection uses the installed **XMage 1.4.63-V2, build 2026-11-17 17:59**, the existing pinned jar hashes in `spikes/xmage/native/pin.json`, and the research source revision **3094d3759325641498c084f912e33b2149e65143**. A source checkout is supporting evidence, not a claim that the downloaded binaries have a verified Git provenance.

`SessionImpl` exposes `createTournamentTable`, `joinTournamentTable`, `startTournament`, `joinTournament`, tournament callbacks and tournament views. `TournamentSwiss.runTournament` automatically creates and plays subsequent rounds. The inspected client interface has no organizer-controlled next-round operation. `TournamentPlayerView` includes points/results/history but no complete structured official tiebreak record. `TournamentGameView` identifies round, match, table and game, with prose results/player labels.

M3.9 therefore uses **application event coordination around native matches**, rather than pretending that a locally reconstructed `TournamentView` is a native constructed tournament. Swiss pairing calls the installed `SwissPairingMinimalWeightMatching` through the isolated Java `CompetitionTool`, passing active entry points and actual prior opponents/byes. The helper uses native `TournamentPlayer`, `Round` and `TournamentPairing` metadata; it never plays a game. Native pairing output must partition the active accounts exactly once. Elimination uses the published application seed/bracket policy described in [brackets and standings](M39BracketsAndStandings.md). These are event policies, not an additional card rules engine or a claim of official tournament sanctioning.

## Boundaries and data flow

```mermaid
flowchart LR
    UI[Angular tournament and player controls] --> Local[Local .NET API]
    Local --> Gateway[Private TLS account service]
    Gateway --> Coordinator[Competition coordinator and atomic registry]
    Coordinator --> Helper[Stateless Java native pairing / deck validation]
    Coordinator --> Seats[Independent owned human bridges]
    Seats --> XMage[Local XMage rules server]
    XMage --> Watcher[Separate native public watcher]
    Watcher --> Buffer[Whitelisted public DTO / server delay buffer]
    Buffer --> ReadOnly[Authorized read-only spectator UI]
```

The domain/application contracts are `Competitions.cs` and `ICompetitionEngine`. `NativeCompetitionEngine` owns Java tool invocation and native create/join/start/read/close calls. The existing game-provider commands, immutable player-specific snapshots, SSE, sideboarding and fresh-decision checks remain responsible for gameplay. Tournament controls cannot submit a target, choose mana, mulligan, pass priority or fabricate a match result.

The local API resolves an explicitly selected saved deck ID and exact revision into native printing entries. Native Modern validation precedes check-in. The coordinator stores a private copy of that submitted revision, not a pointer that later deck edits can change. Check-in locks it; a player may explicitly uncheck while registration is open. No other participant or spectator receives that deck ID, list or private validation explanation. Native match admission validates the deck again.

## Persistence and lifecycle

The existing protected, atomically replaced private registry gains additive competition, entry, pairing, native binding, result, audit and command-receipt records. Accounts, lobbies and competition/result metadata commit in the same serialized application authority. There is no separate SQLite transaction pretending to atomically coordinate an external Java game.

Commands bind account, protocol, unique ID, payload digest and expected event revision. A receipt is saved before an external mutation. Repeated completed commands return their receipt; changed payloads and pending/unknown outcomes never repeat native operations. The ledger is bounded and refuses new commands when full rather than deleting old idempotency evidence. A gateway-only restart can reconnect to verified living native processes. A new engine generation invalidates native bindings, marks interrupted pairings for review and pauses progression without awarding a winner. It preserves account IDs, event membership, locked decks, completed results and audit history; it cannot reconstruct a running game.

Round advancement requires every non-void pairing to have a verified native result or a published bye. Active accounts must be signed in and free of another unfinished table before pairing. Manual progression is the default; optional automatic progression uses the configured bounded break. Pause stops progression, not native clocks or a player's active game. Cancel stops the event without declaring a winner or silently terminating live native games. Dropping/removing an entrant never awards their opponent a win. A still-active native game must finish or be explicitly conceded through that player's game UI.

Only organizer-authorized, reasoned, confirmed **void-and-replace** corrections are supported, in the latest unfinished round. The old result remains in history marked void, and the replacement must be played through XMage. Historical edits after downstream advancement, manual winner entry and administrative reconstruction of lost games are unavailable.

## Authoritative result ingress

Results bind event pairing, both stable account IDs, application table, native table, both native session identities, service generation and the same ordered native game lineage. Both owned native peers must report completion and agree on structured native player win counts. Their controlled native player IDs map each score to the intended account; display names and result prose never select a winner. A unique verified score must reach the configured wins-needed threshold. Ambiguous quit/draw/partial-score contracts remain for review rather than being parsed into a fictional outcome.

The normalized native result key is deduplicated across the competition ledger. Acceptance, pair completion and audit append are saved together. Disconnects, transport errors, browser-submitted scores and cached snapshots cannot award wins. This foundation can later be reused for M4.0, but no league courses, trophies, fees, prizes or payments are implemented in M3.9.
