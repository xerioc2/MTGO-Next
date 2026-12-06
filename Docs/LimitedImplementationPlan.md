# Limited development plan

M3.1 adds native Booster Draft Swiss/Elimination and one installed Cube Draft configuration to M3.0's Sealed event boundary. [Draft validation](DraftValidation.md) records exact executed pod/event coverage and independent failures; [Draft integration](DraftIntegration.md), [Cube integration](CubeIntegration.md) and [architecture](LimitedArchitecture.md) describe the contracts. Historical Sealed evidence remains in [SealedValidation](SealedValidation.md). All Limited formats remain partial: a selectable format is not complete card/product coverage.

## Verified pinned interfaces

Binary inspection of the unchanged 1.4.63-V2 runtime verifies `SessionImpl.createTournamentTable(roomId, TournamentOptions)`, `joinTournamentTable`, `startTournament`, `joinTournament`, `joinDraft`, `sendCardPick(draftId, cardId, Set<UUID>)`, `sendCardMark`, `submitDeck`, `getTournament`, `quitTournament` and `quitDraft`. Metadata exposes tournament types, tournament game types and installed draft-cube names. These signatures are not evidence of a working client event lifecycle.

`TournamentOptions` contains native player types, match options, limited options and round count. `DraftOptions` extends `LimitedOptions` and adds native timing. `DraftPickView` contains the authorized booster, picks, picking state, timeout and pick suggestions; `DraftView` exposes set names/codes, player names, booster/card numbers and booster information. Preserve native identity UUIDs independently of catalog printing IDs. Do not invent booster contents, passing order or pick eligibility.

## Proposed delivery sequence

| Slice | Implementation | Required actual desktop evidence |
| --- | --- | --- |
| Sealed event | Preserve M3.0's separate event provider, native root/subtable bindings, six-booster configurations and native computers; expand each product or event type independently. | Complete native event and standings, including all configured rounds; a pool or one standalone match alone is insufficient. |
| Limited construction | Reuse the event editor's private printing groups, explicit allocation/basic controls and native validation. Add new native pool policies only after verifying their contracts. | Pool conservation, rejected excess copies, native legality errors, basic-printing identity, explicit save/submit, saved constructed decks unchanged. |
| Booster draft pod | Create a native draft tournament and join its draft session. Implement `START_DRAFT`, `DRAFT_INIT`, `DRAFT_UPDATE`, `DRAFT_PICK`, `DRAFT_OVER` and subsequent `CONSTRUCT`. | A legal pack pick through a visible control, native passing and subsequent pack, all rounds/picks, pool construction, complete native match. |
| Cube | Use installed cube metadata and native cube limited options. Add explicit cube selection; defer arbitrary cube upload until its exact native contract/validation is verified. | Known installed cube produces native packs, completes a draft/build/game; names alone never imply support. |
| Rounds/tournaments | Implement `START_TOURNAMENT`, init/update/over views, pairings, round transitions and owned event closure. | Native results advance an actual event; no fabricated standings, pairings or winners. |

Native AI availability for tournament registration and drafting must be independently exercised. A computer playing Commander does not prove it can draft, build a sealed pool or progress tournament rounds. Verify which native player types support each event before exposing them.

## Contracts and security

Use a normalized event context with authenticated owner/session, tournament/draft IDs, event revision and one-use current decision ID. The existing game command envelope must not be reused by inventing a fake game ID before a game exists. Separate pack/pool snapshots from authoritative battlefield snapshots while reusing generic card-group inspection and explicit choice controls.

Expose only the currently authorized pack, picks and pool, not all draft seats' boosters. Retain existing hidden-hand/library filtering for resulting games. Native suggestions are optional information; they must never auto-pick for the human. Bind picks to native offered UUIDs and current booster/revision; stale or uncertain submissions cannot auto-retry. Keep native timeouts distinct from explicit human responses and report any unavoidable native timeout behavior.

Use local-only networking initially. Add bounded reconnect/recovery only against verified living native event sessions; do not recreate a draft, regenerate boosters or replay picks from UI state. Audit event cancellation and computer-session cleanup. Preserve Commander and all six constructed regressions.

## Acceptance and limits

M3.1's acceptance requires **a complete native Booster Draft pod and resulting event**, followed by a verified installed Cube Draft where feasible. Record actual completion rather than promoting an opening-pick or construction-only probe. Native computers draft and build their own seats; the owned human's picks, construction and gameplay remain explicit.

Keep native draft IDs, native offered card UUIDs, booster/card position and one-use pick revision separate from game IDs and catalog printing IDs. Verify the auxiliary UUID-set semantics of `sendCardPick` against the pinned client before exposing burn/multiple-pick variants. Native timeout/autopick behavior must be explicit; no client strategy chooses for the human. Validate reconnecting to the same living pod without regeneration or pick replay.

The initial **Cube Tutor 360 Pauper** workflow uses actual native cube options and the same pod/construction/event controls. Cube Sealed, additional definitions and custom uploads remain unavailable. Do not infer current MTGO lists, exact paper collation or duplicate policy from a displayed name. Verified custom-Cube contracts are an extension point, not an enabled feature.

After Draft/Cube, the next major milestone is the **dedicated graphical overhaul before additional major gameplay systems**: attributed downloadable/cached Scryfall art, playmats/backgrounds, a battlefield-first compact multiplayer layout, smooth interactions, better inspection, adjustable panels/cards/zones, reduced motion/performance settings and precise manual priority/stack/phase controls. Preserve Angular DOM unless measured limits justify a change. Maintain Sealed, constructed, Commander, secure recovery and the original serialization correction with short targeted tests; no multi-hour soak is needed.

Continue inspecting the pinned [SessionImpl](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Common/src/main/java/mage/remote/SessionImpl.java), [TournamentOptions](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage/src/main/java/mage/game/tournament/TournamentOptions.java), draft options/controllers and callback payloads against actual installed binary signatures. The distribution's exact Git SHA remains unknown. Historical M2.9 planned Limited without implementing it; M3.0's actual Sealed evidence supersedes that availability statement.
