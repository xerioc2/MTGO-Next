# M4.0 private league architecture

The private account gateway coordinates persistent league seasons around independent XMage human matches. Angular DOM, the local .NET API, authenticated TLS gateway, pinned Java bridge and XMage rules authority remain intact. League policy does not implement card rules or submit human decisions. This is private hosting, not a public account or matchmaking platform.

## Product boundary

A league has a stable ID, organizer, format string, season ID/name, registration window, start/end times, membership eligibility, status and invitation. The initial verified-format gate is Modern. Domain contracts carry format names without a Modern enum or rules implementation; exposing another format requires native validation and packaged match evidence.

Each course copies a native-validated saved deck revision, belongs to exactly one account/league/season, and accepts **five played matches regardless of wins**. A 3–2 course finishes. One account may have one active course across this private host. The original library deck is never overwritten. Legal native sideboarding is temporary within a best-of-three match; the next match starts from the locked course submission.

`Leagues.cs` contains normalized DTOs, not engine objects. `LeagueService` owns course/queue/season/profile policy. The shared `ICompetitionEngine` / `NativeCompetitionEngine` handles native validation, seat admission, start, read and acknowledged closure for both tournaments and leagues. `CompetitionResultAuthority` checks participant, score and native binding integrity and deduplicates result claims across both competition types. Ordinary lobby controls cannot alter league tables.

## Match and result identity

League match IDs, both course IDs and stable account IDs are distinct from the application table, native table, two bridge session IDs, engine generation and ordered native game IDs. Both persistent accounts independently accept the offer. A durable starting state precedes native work. Uncertain create/join/start calls are never retried. Only the native adapter supplies result objects; no HTTP winner or score submission exists.

The existing native normalizer requires both peers to agree on the finished table, ordered game lineage, native player-to-account mapping and structured scores. A unique winner must reach two game wins. Native per-game result text is retained against its game ID as history; prose never chooses the match winner. League acceptance updates the match, both courses, audit history and any eligible trophy in one atomic registry commit. One played match legitimately counts once for each participating course; it cannot be attached to unrelated courses. Voiding retains its original native result and claim key.

## Persistence and recovery

The existing current-user-restricted private registry gains additive `leagues`, `leagueReceipts` and `profiles` collections. Old registries default these to empty; existing account, deck, inventory, lobby and tournament identities are unchanged. A single mutation semaphore and atomic temporary-file replacement form the application transaction boundary. This is not a distributed transaction with an external Java process, nor an additional SQL database. Existing framework password/ticket/DPAPI protection remains in use.

Commands bind account, protocol, random command ID, payload digest and expected league revision. Receipts persist before work. Exact completed duplicates return their recorded outcome; altered, pending and unknown requests never repeat native work. Queued mutations recheck the captured account session after acquiring the mutation lock. Capacity bounds retain idempotency evidence and fail closed rather than evicting it.

Restart clears queue leases and cancels unaccepted offers, requiring explicit new queue consent. A starting match becomes review. A same-generation gateway restart can retain a verified living native match. A new engine generation invalidates transport sessions and marks unfinished matches review, awarding no winner and restoring no game memory. Locked decks, completed matches, courses, trophies, privacy settings and audit metadata persist. An organizer can void an interrupted match only after its known native resources are closed or lost.

Season expiration stops admission/queueing and expires unstarted courses without results. Already running native matches may finish and report authoritatively. Registration closure alone allows existing courses to keep playing. Account eligibility controls stop future matchmaking without rewriting played outcomes.

See [matchmaking](M40LeagueMatchmaking.md), [profiles/trophies](M40TrophiesAndProfiles.md), [security](M40LeagueSecurity.md) and [executed evidence](M40LeagueValidation.md).

## Portable workflow

Extract the portable ZIP and launch `MTGO Next Server.exe` to host the private community. Local-only is the default; the existing reviewed private-LAN workflow remains separate. Launch `MTGO Next Multiplayer.exe`, review that server's fingerprint and create/sign in to a persistent account with a host-issued enrollment grant. The normal `MTGO Next.exe` offline application remains available.

Open **Leagues**, create a season or join with its private invitation, select an owned saved deck and choose **Validate deck & start course**. Import/build decks through Deckbuilder. **Find league match** queues only that course. Both players explicitly accept the offered match, then choose **Play league match**. Use the normal battlefield controls, including manual priority and sideboarding. **Return to league** shows the accepted match and remaining slots; it does not close or concede an active game. Leaving between matches preserves the course. A season may close registration while existing courses continue.

The ZIP includes its runtimes; running it does not require a JDK, .NET SDK, Node installation or developer tools. The owner is not expected to perform installation/debugging/manual testing for this experiment. No upload/public hosting or firewall change is implied by these instructions.
