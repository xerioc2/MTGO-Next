# Private tournament broadcast mode

The tournament broadcaster role is an explicit event-scoped account grant, separate from organizer, entrant and ordinary spectator roles. A broadcaster can open a dedicated Windows capture window, choose a delayed feature match, inspect public cards/stack/history, toggle the scoreboard and select a clean capture scene. It receives no player command capability. Original placeholders remain the default; remote artwork stays disabled.

## Two visibility boundaries

The existing shared public watcher is unchanged in purpose: its projector never reads native player hands, watched hands, private look/reveal collections, sideboards or decisions. Ordinary spectators receive that public perspective and hand counts only.

Private viewing uses a separate native watcher per broadcaster account session and selected game, bounded to two simultaneous private watchers in this alpha. It never reads a player bridge's hand projection. XMage's verified `REQUEST_PERMISSION_TO_SEE_HAND_CARDS`/`ADD_PERMISSION_TO_SEE_HAND_CARDS` contract creates an actual `UserRequestMessage` with related native watcher identity. `GameSessionWatcher.processWatchedHands` includes a hand only when that player grants that native user permission. Supporting source remains pinned to `3094d3759325641498c084f912e33b2149e65143`; installed binary provenance limits remain unchanged.

The affected player explicitly confirms the named broadcaster and clicks **Consent for this game** in the tournament dashboard. The backend verifies that player's assigned seat/current game and the broadcaster's current account session. That command prepares native requests, requests the exact watcher's permission, and answers only the engine-supplied hand-grant choice whose authoritative related username matches the owned watcher. Browser input supplies neither a native user UUID nor an arbitrary player-action enum. Targets, mulligans, mana, priority and unrelated native requests are never answered by consent.

Application consent is an additional gate. A native grant alone does not authorize release; the private projector accepts only current explicitly scoped native player IDs. Native `watchedHands` supplies exact instance IDs and printing references. Printed metadata is resolved from the installed XMage set catalog, not inferred by name, and is not a claim of live legal costs or actions. Ambiguous native name keys fail closed. The public snapshot remains hand-free; separately typed hand DTOs contain only permitted hands. Server validation rejects private data outside that scope.

The pinned watched-hand contract supplies printed card references rather than complete live card views. Temporary changes to a card while it is in a hand are not independently reconstructed from catalog metadata. Original placeholders work in the capture window; wider media access is not implied by its restricted capability.

## Expiration, revocation and recovery

Consent expires within 30 minutes and applies to one native game, broadcaster account session and private watcher. New games, feature switches, account replacement/sign-out, role loss, engine generation changes, native failure and gateway restart invalidate it. Idle private viewers expire after 30 seconds. No private frame, hand, watcher binding or consent authority is restored from the persistent registry; only bounded mutation receipts and audit metadata persist.

**Revoke and close private broadcast** destroys that watcher's scopes and all delayed private frames, clearing both hands for that broadcaster. It leaves other independently authorized broadcasters separate. Ordinary native hand-visibility revocation also purges the player's private broadcast sessions. Organizer role revocation retires that event/viewer's watcher, consent and buffers under the shared mutation lock before acknowledging the command. Removing and re-adding a role cannot revive earlier consent, even between worker ticks. Every release rechecks current ownership, role, session, game and expiration. A native uncertainty is not replayed or promoted into consent.

The capture UI uses a maximum one-second display lease, polls through its protected local backend and clears hand inspection/data on authorization failure, expired lease, visibility loss or feature change. Late responses for old selection versions are ignored. Previously observed information and recordings cannot be erased; this is a revocation boundary for further application access, not a promise to make viewers forget.

## Delay and dedicated window

The event selects 0, 5, 15, 30 or 60 seconds. Public/private snapshots, hand cards, their stack/history/scores, and the capture window's match-list/status/feature metadata wait in bounded server-held monotonic delay buffers. Re-polling an unchanged version does not reset its timestamp. Each buffer is capped at 96 frames / 8 MiB, with a 2 MiB frame bound; buffer loss waits for fresh eligible data. Grant changes clear prior private buffers. No future/head frame is downloaded for a browser timer to hide.

Only the five-second delay has actual native timing evidence in this increment. A sustained update rate can evict older frames before a longer delay matures; the view then withholds data until an eligible retained frame exists. Longer delays and high-update broadcast workloads need separate validation and retention-policy work, without releasing frames early.

The ordinary tournament dashboard remains live. An authorized broadcaster can see information outside the delayed capture scene, so this is **not certified stream-sniping prevention** or a spoiler-proof delay of the entire event. Existing ordinary public watching retains its documented public-only scope.

The dedicated window has an isolated in-memory browser partition, no player preload or Node access, normal sandbox/web security and an HttpOnly local capability. The backend limits it to one event's broadcast reads and feature selection/closure. It denies game state/commands, player consent, account management and organizer routes, even if the account independently owns a player seat. The capability is bound to the local account epoch; sign-out/replacement invalidates it. Electron origin/method restrictions add a second boundary. No credentials appear in URLs, renderer storage or broadcast DTOs. Capture rendering avoids background throttling; it does not keep private data alive beyond the display lease.

## Player-facing workflow

1. Organizer authorizes an existing private-server account as broadcaster. Ordinary spectator authorization grants public viewing only.
2. Broadcaster signs in, opens the private event and chooses **Open broadcast window**, then selects a current feature match. A late watcher waits for a normal native game update; Player Mode never plays an action for it.
3. Each player separately reviews **Broadcast consent**, confirms the named broadcaster and consents for the current game. Unconsented hands remain hidden independently.
4. Broadcaster selects **Clean capture** or toggles the scoreboard; inspection/stack/history stay read-only. This is an OBS-friendly application capture surface, not an installed OBS plugin or external transparent overlay.
5. For a new game, choose **Prepare current game** and obtain fresh player consent. Revoke from the player dashboard/native privacy controls, or remove the broadcaster role from the organizer desk.

Actual package, privacy, delay, visual and lifecycle results and all remaining limits are recorded in [validation](M42Validation.md). Public hosting, arbitrary viewer scale, durable private replay archives and private league/Limited broadcasts are not implied.
