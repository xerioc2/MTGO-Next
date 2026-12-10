# M4.2 tournament and broadcast security

The private TLS gateway, protected local desktop pairing, independent account sessions and player-specific Java bridges remain the authority boundaries. Local-only startup is unchanged; prior private-LAN opt-in is preserved. No firewall, router, public listener, official MTGO connection or internet-scale claim is added.

## Role and hidden-information boundaries

An organizer may grant or revoke an event broadcaster role and designate a feature match. Neither operation supplies a native player seat or hand permission. Ordinary spectators retain the existing public-only projection. A broadcaster's private watcher is independent of every player bridge and every other broadcaster. The alpha permits two private watchers, each bound to one current native game and one broadcaster account session.

Only a current assigned participant can confirm their own hand consent. The server resolves the participant and native player identities; the browser cannot select another player, native user UUID, action enum or permission button. An explicit consent prepares native hand requests, sends a request from the owned watcher and answers only an open native hand-permission request whose related username matches that watcher and whose offered button is the verified hand-grant action. Rules decisions and unrelated requests remain unanswered.

Actual native `watchedHands` and a current application grant are both required. Projection resolves exact instance IDs and installed set/collector references, fails closed on ambiguous native name keys, and never reads the player bridge's own-hand collection. The public snapshot remains hand-free. Separate permitted-hand DTOs are validated for scope, identity, visibility, ownership, zone and bounds before buffering or release.

## Revocation and stale state

Every private release checks current account/session, event role, native binding/game, generation, expiry and active-viewer lease. Consent lasts at most 30 minutes and never crosses a game or feature switch. An idle private viewer expires after 30 seconds. Player revocation destroys the owned private watcher and both hand scopes/buffers for that viewer; other independently consented viewers stay separate. Native hand-privacy revocation also purges affected application sessions. Organizer role removal synchronously closes that event/viewer's watcher and clears private state before acknowledgment, so immediate regrant cannot restore old consent. The worker remains a fallback for expiry, transport/account loss and unexpected authorization changes.

Private frames and consent are memory-only. Restart does not restore them. Durable receipts prevent replay of an uncertain native request or answer; the bounded ledger refuses new commands when full. Capture data and pinned inspection clear on network/authorization failure, visibility loss, feature switch or a display lease of at most one second. Late responses from an old feature selection are ignored. Previously recorded information cannot be erased.

Private catalog initialization finishes during bounded watcher startup using public printing metadata, before any consent scope exists. The normal read and deserialization limits remain unchanged. A native read timeout or disappearance of a previously ready view retires the watcher, consent and every buffered hand. An initial 404 may wait only while native connection health remains valid; disconnected health fails closed. Retirement audit records only a safe exception class or HTTP status, not raw native objects, card data or transport headers.

## Capture capability and delay

The dedicated Electron window uses a separate in-memory partition, no player preload or Node access, sandbox/context isolation and normal web security. Its HttpOnly capability is limited by the local backend to one event's broadcast reads and open/close selection. It is tied to the local account epoch and expires within one hour. Gameplay, player consent, account administration and organizer commands are denied by the backend. Renderer URL/method restrictions are an additional boundary, not the sole authorization mechanism. Credentials never appear in URLs or broadcast DTOs.

Public/private frames, permitted hands, stack/history/scores and capture match-list/status/feature metadata wait in bounded monotonic server buffers. Grant changes destroy earlier private buffers. No future private frame is downloaded for a browser timer to hide. The ordinary event dashboard is live and recordings remain possible, so this is not certified stream-sniping prevention or complete event-wide spoiler protection.

## Validation scope

The 24 focused .NET broadcast cases cover independent roles/viewers, exact current-player consent, both visibility gates, revocation, native privacy purge, feature/game change, account replacement/expiry, active consent expiry, event/epoch-scoped capture cookies, hostile projected fields, bounded delay, uncertain/deduplicated receipts, read timeout, lost view, connected/disconnected startup 404s and deterministic revoke/regrant before a worker tick. Sixteen competition tests cover native peer/result lineage, live-score non-completion, game three, Swiss score/deduplication, ambiguous-score review and bracket advancement. Native checks exercise scoped `watchedHands`, exact printing metadata, ambiguity rejection and native request metadata without exposing native user UUIDs.

[Executed validation](M42Validation.md) records actual packaged consent/delay/read-only/revocation evidence, failures and remaining gates. Unit substitutes are not proof of native transport or human usability. Full leagues, unrelated Commander/Limited events, endurance, external streaming/OBS integration, two-Windows transport and public hosting are outside this milestone's focused validation. Local append-only application audit is not tamper-proof against an administrator controlling the Windows account and filesystem.
