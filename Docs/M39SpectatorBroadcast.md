# M3.9 spectator and broadcast foundation

M4.2 retains this public-only projector and adds a separate, per-account private watcher with explicit native and application player consent. Its dedicated capture window and bounded server delay are described in [current broadcast mode](M42Broadcast.md), [security](M42SecurityValidation.md) and [validation](M42Validation.md). The unavailability statements below describe the M3.9 artifact, not the later implementation.

## Scope

Private-event organizers can authorize an existing private-server username as a spectator or public broadcaster. Entrants and organizers can also view public feature matches within their event. Viewing roles do not join a native player seat and do not grant game-command rights. The tournament page offers feature-match selection and a clean **OBS presentation** with player names, life, public game scores/clocks, turn/phase/priority, battlefield, stack, public zones and a watcher-only game log. Card inspection remains read-only. This is a local desktop capture surface, not an OBS plugin, hosted stream, public spectator URL or multi-scene production suite.

The native contract is `SessionImpl.watchGame(gameId)` / `stopWatching(gameId)` and `GameSessionWatcher` callbacks. An independent headless Java `ObserverBridge` connects as a watcher rather than taking a player's credentials. Its generated username must obey the installed native server's **3–14 character** bound. It accepts no player/mana/target/priority/sideboard/game-command routes. Java deserialization retains the existing bounded, message-scoped policy and one-attempt remoting guard.

The pinned `GameController.watch` seeds a late watcher with its cached pregame `GAME_INIT`, not a newly calculated current battlefield. A live probe confirmed that the next actual legal player response produced `GAME_UPDATE_AND_INFORM` with the current public permanents. The bridge therefore withholds the initial cache and waits for a subsequent native update. An idle table may keep a new viewer waiting until normal play continues; Player Mode never submits a decision to refresh a spectator. The external QA harness continues its normal visible-control play while the watcher attaches.

The normalized public frame uses an explicit whitelist: battlefield, stack, graveyard, public exile/command objects, native public top-card reveals, life/counters, phase/priority, hand/library counts and public watcher messages. Face-down objects retain structural identity without names/printing/rules. It does not read native hand/sideboard/choice/looked-at collections. Other revealed collections are deliberately omitted pending broader permission/retention verification. The .NET boundary rejects private zones, player engine context, game actions or hidden identity metadata.

## Native hand consent: unavailable in M3.9

The inspected `GameSessionWatcher.processWatchedHands` checks `player.hasUserPermissionToSeeHand(nativeUserId)` and populates `watchedHands`, keyed by player name. Existing native requests grant/revoke a native user's permission to see a player's hand. This is not by itself an event/account/broadcaster consent model.

A single shared watcher cannot safely reuse such a grant for multiple broadcasters. A complete implementation needs independently owned viewer sessions or another verified scoped projection, explicit consent from **each** player, stable account/native-user binding, scope/expiry, audit history, per-viewer delay queues, fail-closed reconnect and revocation that clears every affected cache and screen. Organizer permission is not player consent. M3.9 therefore never requests a private-hand grant and always omits `watchedHands`, even if a native grant were received elsewhere.

**M3.9.1 follow-up:** verify this per-broadcaster consent/revocation contract before exposing private hands. There is no UI toggle that pretends otherwise.

## Delay and switching

An event may select **0, 5, 15, 30 or 60 seconds** of public battlefield-feed delay at creation. The server captures already whitelisted public frames, measures elapsed time with a monotonic clock and releases only a frame whose server capture age meets that delay. A repeated poll does not refresh its capture timestamp. Queues are bounded to 96 frames / 8 MiB per match, with at most four tracked native games. A new game invalidates the old game's queue. When bounds drop frames, the server waits for an eligible newer frame; it never shortens the delay to fill the screen.

This is **not a spoiler-proof delay of the whole event**: directory, registration, pairings, standings and tournament result metadata remain live. The read-only feed explicitly says so. A broadcaster should capture only its presentation view and avoid live event navigation when a delayed presentation matters. The public feed itself never sends its future/head frame to the browser for a cosmetic timer to hide.

Feature switching changes the authorized pairing context, clears incompatible client frames/inspection and rechecks event membership. A service/gateway restart may lose delay queues and require fresh buffering. Revoked viewers receive no more authorized frames; their polling UI clears the displayed frame on its next failed read. Previously observed public information cannot be erased from recordings. Private-hand revocation/delay is not claimed because private-hand broadcasting is disabled.

An ended match/new round may no longer have a retained public frame; completed standings remain in the event history. Replays, final-frame archival, synchronized delayed standings, arbitrary observer scale and advanced scenes remain follow-up work. The public frame's capture timestamp is a gateway observation time, not a guarantee of a native engine event timestamp or a constant end-to-end latency.

## Local capture workflow

1. Sign in through a separate Multiplayer desktop profile with an authorized event-viewing account.
2. Open **Tournaments**, choose the private event and select **Watch public match**.
3. Wait for an authorized delayed frame, then choose **OBS presentation**. Capture that application window using the broadcaster's own OBS installation if desired; no OBS dependency is installed by this milestone.
4. Switch feature matches using the read-only selector. Exit presentation to return to event navigation.
5. The organizer can revoke the exact viewer username. Signing out/replacing the account session also ends its authorization.

No owner-run OBS or manual playtesting is required by the AI experiment. Actual automated frame, privacy, delay, switching/revocation and screenshot evidence, including failed attempts, belongs in [M3.9 validation](M39TournamentValidation.md). A rendered presentation and short latency observation do not establish public hosting, stream production readiness or human usability certification.
