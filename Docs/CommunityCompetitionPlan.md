# Community competition boundary — M3.9 and M4.0 plan

M4.2 extends this shared boundary with [best-of-three event contracts](M42Tournaments.md), [consent-aware private tournament broadcasts](M42Broadcast.md) and [separate security/validation gates](M42SecurityValidation.md). Earlier public-only limitations below retain their milestone context. Broader fields/formats, official tiebreaks, verified drawn-match normalization and league/Limited broadcasts remain separate work.

M4.1 extends the delivered shared boundary with [multi-format leagues](M41MultiFormatLeagues.md), [linked seasons](M41SeasonLifecycle.md), [competitive/casual integrity](M41CompetitiveIntegrity.md) and [artifact-bound evidence](M41LeagueValidation.md). The original staged design below is historical context. Future changes use [risk-based validation](DevelopmentWorkflow.md); full events are reserved for changed lifecycle/result/persistence/security boundaries and explicit release gates.

M3.9 implements the bounded private Modern coordinator and public spectator boundary described in [architecture](M39TournamentArchitecture.md) and [validation](M39TournamentValidation.md). The original shared design below remains a staged plan: M4.0 implements [private Modern leagues/trophies](M40LeagueArchitecture.md), with [separate executed course evidence](M40LeagueValidation.md). M4.2's private tournament broadcast extension is described above; official tiebreaks and broader competition capacity remain unavailable. M3.8 presentation remains preserved. Reuse the M3.7 account ID, expiring transport session, private membership and owned native-seat boundaries; keep .NET as the application authority and XMage as the rules authority.

## Shared service

Use one transactional competition authority for `Competition`, `Season`, `Entry`, `SubmittedDeckRevision`, `Round`, `Pairing`, `LeagueCourse`, `CourseMatch`, `NativeMatchBinding`, `AuthoritativeResult` and append-only `AuditEvent`. IDs are application identities; native game/table/tournament references and their service generation remain separate. Keep each uploaded deck private to its player and explicitly authorized organizer operations. Account authentication alone grants no competition access.

A result ingress accepts only a verified owned native match/tournament outcome, bound to the expected participants, pairing/course, native table/game lineage and service generation. It never accepts a browser's winner/score claim. A durable unique native-result key and transaction prevent duplicate awards, round advancement or trophy writes. An uncertain/lost native match is not a fabricated win, completed round or league course. Preserve known receipts; retries may read an accepted receipt but cannot replay uncertain native actions.

Persist enrollment, state changes, result provenance, corrections, organizer actions and trophy decisions with actor/reason/previous revision. Authorize and audit every administrative change; a display name or new invitation cannot claim an organizer role or another seat. Backups preserve competition metadata, not recoverable engine memory. Verify database migration/restart semantics in the actual portable/private-host workflow before promotion.

## M3.9 tournament delivery gates

Inspect the pinned XMage tournament/match/session APIs and actual binary contracts for constructed Swiss, single elimination, standings/tiebreaks, byes, round completion and drops. Existing offline Limited Swiss/elimination evidence does not establish a human constructed tournament. Do not invent native pairings, tiebreaks, winners or an elimination bracket if the verified adapter cannot represent them. Record listed, deck-validated, creation-supported, player-demonstrated and complete-event evidence separately. Unsupported variants remain unavailable with a clear explanation.

Build private organizer invitations, registration/deck revisions/readiness, tournament creation, authoritative match reporting, native-supported advancement, drops/closure and persisted results history. Exercise complete small Swiss and elimination events independently through actual organizer/player controls. Keep event, round, match and individual game completion distinct.

## Spectators and broadcasters

Introduce separate expiring read-only roles bound to a private competition and explicit feature match. Verify native spectator APIs; never reuse a player's bearer or bridge as an observer credential. Reads cannot acquire command/mana/target/mulligan/sideboard rights. Default projections omit private hands/pools/picks. Private-hand visibility requires explicit, scoped player consent through verified native/private-view interfaces; organizer/broadcaster status is not consent.

Feature-match switching must invalidate the old authorization/context and discard incompatible buffered data. Apply broadcast delay on the server to an already authorized projection, in a bounded queue with timestamps and declared limitations. Recheck authorization and consent at release; revocation drops affected buffered private information. Do not offer a "delay" implemented only by hiding live secrets in the browser. Handle disconnects/ended games without leaking another match's buffered views. Validate spectators and consent/revocation independently before availability.

Provide an OBS-friendly read-only presentation with no credentials in URLs, captures or browser storage. A documented safe capture workflow is separate from internet broadcast hosting; no public ingress is authorized by this plan.

## M4.0 league delivery gates

Create account-owned courses with exactly five accepted authoritative constructed match results, selected format, history and course completion. Grant a 5–0 trophy only in the same result-ingestion transaction that verifies the fifth unique win. Seasons and leaderboards query accepted records, not submitted client scores. Profiles expose only permitted community data.

Before awards, enforce distinct account seats, a repeated-opponent policy, unique native results and one course allocation per accepted match. Record suspicious repeated pairings, reciprocal/rapid concession patterns and administrative corrections for review; basic heuristics cannot certify the absence of win trading. Separate legitimate native concessions from fabricated results. Do not silently overwrite history or auto-punish players on an unexplained heuristic. Restrict corrections and preserve their audit trail.

Initial achievements are cosmetic. Monetary entries, redeemable prizes, payments, public matchmaking and internet-scale deployment remain out of scope. Each milestone gets its own capability matrix, focused acceptance evidence, portable build and local checkpoint; no push/publication without permission.
