# M3.9 brackets and standings

Initial events contain 2–4 persistent private-server accounts and Modern native matches. Registration order establishes public seeds. Before round one the organizer can move an entrant up; seeds and locked deck revisions remain fixed once play starts. A different ranking system or randomized seed is not implied.

## Swiss

The installed XMage `SwissPairingMinimalWeightMatching` receives active entrants, accepted match points and prior completed pairings/byes. Its native output supplies the opponents and any bye. The application checks that no active entrant is missing or duplicated. It does not generate an alternative Swiss pairing if the helper fails.

This private community policy uses:

| Value | Policy |
| --- | --- |
| Verified match win | 3 points |
| Verified match loss | 0 points |
| Published native pairing bye | 3 points, recorded separately; no invented game score |
| First tiebreak | Sum of opponents' current accepted match points |
| Second tiebreak | Accepted game wins minus game losses |
| Final deterministic order | Published seed |

These are **explicit application standings**, not official Magic Tournament Rules opponent/game match-win percentages and not a claim that the native `TournamentPlayerView` exposes them. A bye is not a played match. The result ledger currently requires a unique verified native score winner; an ambiguous completed draw/quit requires review and is not silently assigned points. Draw-point ingestion and official tiebreak policies are follow-up contracts.

The configured one to three rounds must finish before the first ranked entry is recorded as the event winner. A complete representative event is evidence for that workflow, not every deck, tiebreak permutation, native pairing randomization or large tournament. Repeated-opponent handling comes from the pinned native pairing implementation; this small player cap cannot promise an opponent history that is mathematically possible at every requested round count.

## Single elimination

Two entries produce a final. Three or four entries use the published four-slot order **seed 1 vs 4; seed 2 vs 3**. An absent initial slot is a published bye. The next round pairs the verified winners in bracket-slot order. The Angular bracket shows seeded names, authoritative scores/winners, byes and pending advancement; no future winner is prefilled.

An advancing account that drops blocks automatic replacement of its slot. The organizer can pause/cancel or use a supported latest-round void-and-replay correction; there is no fabricated walkover winner. The final must have an accepted native result before the event completes.

Voided pairings/results remain in the audit ledger but do not contribute points or advancement. Replacement pairings occupy the same visible round/slot; the original is retained in history. Once later rounds have started, retrospective bracket rewriting is unavailable.

See [validation](M39TournamentValidation.md) for actual participant counts, complete events, match/game counts, bye coverage and unverified variants. Selecting a structure alone does not establish completion.
