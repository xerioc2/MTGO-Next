# M4.1 competitive records and integrity

## Competitive and casual policy

A competitive 5–0 trophy requires **five played native wins against five distinct account IDs**, in one non-dropped/non-expired/non-corrected locked course. Award at most once per course, with all five native result keys retained. Six eligible accounts are therefore the minimum community population for a qualifying course. Merely having six registered users does not guarantee five willing, available opponents. Default matching waits for new opponents; it awards no byes or fictitious wins.

An organizer can enable small-population rematches for a competitive season. Each repeat waits until both accounts have queued for at least 30 seconds. New opponents remain preferred; a repeated opponent permanently disqualifies that course from an undefeated trophy. The native played match still counts toward the five-match course and ordinary record. Policy cannot be changed in the middle of a season.

A separate **Casual** season always permits those delayed rematches. Completing five native matches yields a derived **Five-match casual finisher** badge regardless of wins. It never grants a competitive 5–0 trophy, even with five unique opponents. Corrections remove a dependent finisher badge and append a revocation audit. The UI, profiles and reports distinguish badges from trophies. There are no monetary entries, prizes, purchases or redeemable rewards.

## Community standings

Canonical season order is non-revoked competitive trophy count descending, played match wins descending, losses ascending, then stable account ID. The archived champion uses that order. Alternate **Match record** order is wins, fewer losses, trophies, then canonical rank. **Completed courses** order is completions, trophies, wins, fewer losses, then canonical rank. Alternate views do not change the season champion. Only complete five-match courses count as completions; dropped/expired/corrected entries do not. Draw/ambiguous native completions still require review and are not invented as league results. These are community policies, not official MTGO ratings, Elo or official tournament tiebreaks.

Archived corrections retain the original native claim and evidence. A void removes its contribution from standings/history totals, marks a completed course corrected, revokes its trophy/badge and rebuilds archived ranks/champion under a new archive revision. Successor records/decks stay separate. Administrators cannot type a winner/score or overwrite the previous result.

## Boundaries

All mutations authenticate a persistent account, recheck its session after the shared mutation wait, and bind protocol/command ID/digest/expected revision. Only the organizer may schedule, close, archive, create a successor, change eligibility or void. Account-owned queue/ready/drop actions cannot substitute another account. Both ready confirmations are independent. Native table/session/generation/participant/game/score bindings and unique result claims remain shared with tournaments. The fifth result, both course completions and eligible trophy are updated atomically; duplicate concurrent delivery cannot add another award.

Private decks, printings and hidden opponent cards never enter other-account league/profile views. Profiles honor prior visibility; archived membership and successor membership remain separate. Guest/ordinary-lobby controls cannot mutate league-owned tables. Expired offers, disconnects, uncertain starts and lost games award nothing. Authenticated local TLS, certificate verification, protected stored tickets, localhost native services, private LAN opt-in and the bounded serialization correction remain intact. This milestone adds no firewall allowance or public hosting.

Repeat season account matchups, recently admitted accounts, unusually short results and native concession prose produce review signals, not automatic cheating findings or penalties. Host-issued account enrollment and distinct account IDs do not prevent collusion, Sybil accounts or all win trading. There is no IP/device surveillance or tamper-proof audit against the host operator. Existing fail-closed capacity limits retain history: 64 accounts, eight native human peers per engine generation, 64 retained seasons, 4,096 courses per season and 16,384 league/profile receipts.

Targeted tests cover closure/rollover idempotency, concurrent fifth-result delivery, trophy races, unauthorized administration, archived correction/rank/champion recalculation, cross-season course isolation, repeat matchups, legacy migration and privacy. See [executed packaged evidence](M41LeagueValidation.md); fake unit-test scores are never gameplay evidence.
