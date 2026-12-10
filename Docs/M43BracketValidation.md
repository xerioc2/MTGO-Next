# M4.3 bracket and competition integrity

## Scheduling policy

`CompetitionBracket` is an application scheduling helper, not a Magic rules engine or Swiss implementation. It bounds design calculations at 64 entrants while the service's hosting cap remains eight. First-round seeds are recursively mirrored: eight entrants use **1–8, 4–5, 2–7, 3–6**. A partial field is padded to the next power of two, assigning explicit byes to the highest seeds. Byes record scheduling advancement and three community points, not fabricated native game wins or a result key.

Later elimination rounds take only the previous round's complete, slot-ordered winners. The expected power-of-two field size and distinct identities are checked before pairing neighbors. Incomplete/reviewed matches, missing winners, duplicate winners or a dropped advancer fail closed. Eliminated accounts are not required to stay signed in; actually paired accounts must remain authenticated and free of unfinished native tables.

Swiss continues to invoke XMage's `SwissPairingMinimalWeightMatching` with current native-account identities, community match points, completed pairings/byes and last-round flag. The response must partition the active entrants exactly once. Drops are omitted from the next active field; native history involving absent opponents follows the existing helper behavior. No local Swiss algorithm, automatic human play or browser result claims were added.

## Executable checks

- .NET deterministic fixtures: 2/3/5/7/8/16/32/64-entry seeding, exact entrant partitions and bye counts, eight-entry seed order, distinct-winner advancement and rejected missing/duplicate/oversized fields.
- Application fixture: eight registrations/check-ins, full-capacity rejection, four simultaneous starts, three Swiss rounds or 4→2→1 elimination progression through a test engine, bound result deduplication, final event result and retained history.
- No-show/drop fixture: pre-round removal frees a seat; a dropped advancer blocks rather than granting a walkover.
- Real Java helper: eight entrants over three native Swiss pairing calls, seven-entrant byes and a dropped entrant with retained history. Synthetic points/history are inputs; no games are claimed by this test. It asserts exact active-field partitions, feasible early-round no-rematch behavior and no repeated byes in these fixtures.
- Existing result, replay/receipt, deck lock, session expiry, access, broadcast and recovery regressions remain independently executable.

Run `scripts/Test-Development.ps1 -Group Integration -Case TournamentFormats` for focused native validators/pairing, and `dotnet test --no-restore --filter FullyQualifiedName~CompetitionTests` for the scheduling/result boundary. Use `-Group RealEngine -Case TournamentEightOpening` for eight actual packaged accounts and bounded native openings. The additional-format complete match is separately selected with `-Group FullEvent -Case TournamentPauperMatch`.

The test engine's deterministic results are explicitly fixtures. Only the portable native match and its two-peer lineage establish genuine gameplay. No full eight-player event, 16/32/64-player hosted event or endurance run is part of this milestone's acceptance.

Executed: **40 competition tests** within the passing **286-test .NET suite**, the focused native validator/Swiss programs, B's **eight registered and checked-in actual accounts / eight native human sessions / four simultaneous openings**, and C's complete additional-format native match. The eight-player run stops with zero native results and no event winner. A preceding QA-only assertion counted two future-round placeholders as actual pairings; its stopped attempt remains recorded, and the driver now selects the four real `data-pairing-id` cards. Existing league functionality received a real six-format directory smoke; Commander/Limited received native contract smokes rather than unrelated complete events.
