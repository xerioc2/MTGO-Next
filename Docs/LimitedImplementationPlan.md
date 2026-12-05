# Limited: next implementation milestone

Limited remains unavailable in the desktop. This is an implementation plan, not a completed Draft/Sealed/Cube feature. Keep the existing renderer, .NET backend, protected local bridge and manual human decisions. Build one native sealed event to completion before broadening to a draft pod.

## Verified pinned interfaces

Binary inspection of the unchanged 1.4.63-V2 runtime verifies `SessionImpl.createTournamentTable(roomId, TournamentOptions)`, `joinTournamentTable`, `startTournament`, `joinTournament`, `joinDraft`, `sendCardPick(draftId, cardId, Set<UUID>)`, `sendCardMark`, `submitDeck`, `getTournament`, `quitTournament` and `quitDraft`. Metadata exposes tournament types, tournament game types and installed draft-cube names. These signatures are not evidence of a working client event lifecycle.

`TournamentOptions` contains native player types, match options, limited options and round count. `DraftOptions` extends `LimitedOptions` and adds native timing. `DraftPickView` contains the authorized booster, picks, picking state, timeout and pick suggestions; `DraftView` exposes set names/codes, player names, booster/card numbers and booster information. Preserve native identity UUIDs independently of catalog printing IDs. Do not invent booster contents, passing order or pick eligibility.

## Proposed delivery sequence

| Slice | Implementation | Required actual desktop evidence |
| --- | --- | --- |
| Sealed event | Add an event provider/context separate from live game snapshots. Create the native sealed tournament, seat a human and supported native computers, receive the owned pool and native construction callback. | Server generates a real pool; only authorized pool cards appear; save/build/submit a native-valid deck; play a complete resulting match. |
| Limited construction | Extend the existing editor with a match/event-local pool and main/side allocation. Reuse card search/inspection and explicit quantities, with native pool-instance IDs and bounded catalog references. | Pool conservation, native legality rejection, basic-land handling, explicit submit, saved constructed decks unchanged. |
| Booster draft pod | Create a native draft tournament and join its draft session. Implement `START_DRAFT`, `DRAFT_INIT`, `DRAFT_UPDATE`, `DRAFT_PICK`, `DRAFT_OVER` and subsequent `CONSTRUCT`. | A legal pack pick through a visible control, native passing and subsequent pack, all rounds/picks, pool construction, complete native match. |
| Cube | Use installed cube metadata and native cube limited options. Add explicit cube selection; defer arbitrary cube upload until its exact native contract/validation is verified. | Known installed cube produces native packs, completes a draft/build/game; names alone never imply support. |
| Rounds/tournaments | Implement `START_TOURNAMENT`, init/update/over views, pairings, round transitions and owned event closure. | Native results advance an actual event; no fabricated standings, pairings or winners. |

Native AI availability for tournament registration and drafting must be independently exercised. A computer playing Commander does not prove it can draft, build a sealed pool or progress tournament rounds. Verify which native player types support each event before exposing them.

## Contracts and security

Use a normalized event context with authenticated owner/session, tournament/draft IDs, event revision and one-use current decision ID. The existing game command envelope must not be reused by inventing a fake game ID before a game exists. Separate pack/pool snapshots from authoritative battlefield snapshots while reusing generic card-group inspection and explicit choice controls.

Expose only the currently authorized pack, picks and pool, not all draft seats' boosters. Retain existing hidden-hand/library filtering for resulting games. Native suggestions are optional information; they must never auto-pick for the human. Bind picks to native offered UUIDs and current booster/revision; stale or uncertain submissions cannot auto-retry. Keep native timeouts distinct from explicit human responses and report any unavoidable native timeout behavior.

Use local-only networking initially. Add bounded reconnect/recovery only against verified living native event sessions; do not recreate a draft, regenerate boosters or replay picks from UI state. Audit event cancellation and computer-session cleanup. Preserve Commander and all six constructed regressions.

## Acceptance and limits

The next milestone should deliver **one complete real Sealed event workflow**, plus a short verified draft-pick prototype if feasible. Expand to a complete native draft pod and cube configuration only after sealed construction/event transitions work in the packaged client. Use short unit, native and desktop tests; no multi-hour soak is needed during this feature work.

Before implementation, inspect the pinned [SessionImpl](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Common/src/main/java/mage/remote/SessionImpl.java), [TournamentOptions](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage/src/main/java/mage/game/tournament/TournamentOptions.java), native limited options/controllers and callback payload implementations. Record binary/source compatibility separately; the distribution's exact Git revision remains unknown. No full Limited subsystem was implemented during M2.9.
