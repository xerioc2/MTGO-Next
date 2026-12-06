# Native Booster Draft integration — M3.1

The .NET API and Angular DOM client retain the existing game and Limited boundaries. XMage creates the pod, generates boosters, makes its computer seats' picks, passes packs, validates decks, pairs matches and calculates results. Player Mode contains no drafting strategy. See [executed validation](DraftValidation.md) for completed configurations and the exact portable artifact; a connection probe is not a complete event.

## Pinned implementation

The original distribution remains 1.4.63-V2 / 2026-11-17 17:59, archive SHA-256 `b6f5d182aafd40e531e05647a15245456ff9e7e3d5ef684cd946af397150f191`, with its 86 original jars unchanged. Separately inspected source revision is `3094d3759325641498c084f912e33b2149e65143`; the binary Git revision remains unknown. Existing per-message serialization limits and the single construction-time null guard remain intact. No additional rules-engine source modification is needed for drafting.

`BoosterDraftSwissTournament` and `BoosterDraftEliminationTournament` have native draft, construction, competition and winner stages. Installed types support four through sixteen entrants and three boosters; the client restricts setup to four/eight seats. Eight seats select three Swiss rounds, four seats two; Elimination uses its native bracket. Match rules remain native Limited, best of three, with London mulligans. Initial construction has no timer after the preserved M3.0 guard.

Sources: [Swiss tournament](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Server.Plugins/Mage.Tournament.BoosterDraft/src/mage/tournament/BoosterDraftSwissTournament.java), [Elimination tournament](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Server.Plugins/Mage.Tournament.BoosterDraft/src/mage/tournament/BoosterDraftEliminationTournament.java), [Swiss type](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Server.Plugins/Mage.Tournament.BoosterDraft/src/mage/tournament/BoosterDraftSwissTournamentType.java), [DraftOptions](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage/src/main/java/mage/game/draft/DraftOptions.java).

## Verified SDK contracts

| Native contract | Application behavior |
| --- | --- |
| `createTournamentTable`, human/computer registration, `startTournament` | Existing authenticated event setup, explicit product/structure/pod selection |
| `START_DRAFT`: root `TableClientMessage`, callback object ID = draft ID, tournament player ID | Bind the owned root/player/draft; join after the tournament binding exists |
| `SessionImpl.joinDraft(draftId)` | Start the native headless session without Swing |
| `DRAFT_INIT`, `DRAFT_PICK`: `DraftClientMessage(DraftView, DraftPickView)` | Native one-based pack/pick, pod names, owned booster/picks and remaining timeout |
| `DRAFT_UPDATE`: header without a pick view | Update progress without relabeling an older booster as the next pick |
| `setBoosterLoaded(draftId)` | Automatic transport receipt, independent of any human card choice |
| `sendCardPick(draftId, cardId, Set<UUID>)` | One explicitly confirmed offered instance; normalized own-pool result |
| `DRAFT_OVER` | Close pick controls; a draft ended, not necessarily its tournament |
| `CONSTRUCT` | The actual drafted pool enters the existing Limited editor |
| Native match callbacks and tournament views | Existing gameplay/sideboarding, round handoff and native final results |

The installed SDK's `setBoosterLoaded` always returns `false` after invoking a **void** native method. Source and bytecode agree. That boolean is not an acceptance receipt. The first isolated probe incorrectly treated it as one; the corrected probe completed all 45 manual picks in an eight-seat M10 pod and in a four-seat native Cube pod. Neither probe completed its tournament.

The auxiliary UUID set in `sendCardPick` controls the native client's organization of its **own** picked cards for construction. `DraftPlayer.prepareDeck` uses it to move unhidden picks into the main deck. It is not a burn-pick or multiple-pick parameter. MTGO Next sends an empty set and leaves construction to the human. Rich Man, burn/multiple-pick and custom draft variants are not offered.

Sources: [DraftSession](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Server/src/main/java/mage/server/draft/DraftSession.java), [DraftController](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Server/src/main/java/mage/server/draft/DraftController.java), [client interactions](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Client/src/main/java/mage/client/draft/DraftPanel.java), [SessionImpl](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Common/src/main/java/mage/remote/SessionImpl.java), [DraftPlayer](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage/src/main/java/mage/game/draft/DraftPlayer.java).

## Ownership, ordering and timing

`DraftLane` projects only `DraftPickView` from the authenticated human SDK session. Simple instance views are enriched from their native set/collector printings. Native UUIDs identify physical draft instances; an opaque printing ID groups metadata. The construction pool continues to conserve actual printing quantities. Other seats' packs, picks and decks never enter browser DTOs.

The new `IDraftDecisionProvider` uses `/api/xmage/draft`; Java `/draft` shares the existing private backend credential, strict loopback Host/method/Origin/body limits. A pick binds protocol version, bridge generation, tournament/root table/player/draft, pack/pick, one-use decision ID/revision, offered instance UUID and unique command ID. There is no fabricated game ID before play. Identical acknowledged commands return the cached receipt without another native pick; changed command payloads or stale/foreign/unoffered choices are rejected. Queued work is distinct from an observed requested card. An unconfirmed request is not replayed automatically.

Duplicate boosters preserve the current decision and cannot extend its deadline. Older pack/pick tuples and RPC replies cannot erase a newer native decision. A header-only update closes old choices until the authorized new booster arrives. Native completion cannot be undone by a late draft callback.

The native SDK's pick method accepts draft/card UUIDs without an atomic expected-pack/pick parameter. The bridge validates against its freshest owned callback before transport, and XMage checks current booster membership. This preserves the engine's authority but cannot add a server-side conditional revision to that upstream RPC. Near-deadline transport/callback races remain a compatibility limit; uncertain requests are never replayed.

Native `BoosterDraft` passes left, right, left across the three packs. Actual desktop evidence records original instance sets returning after one circuit of the pod. The direction label translates the verified native algorithm; the client does not perform passing.

The offered timing is native Beginner: 150 seconds for the first pick, decreasing to 10 seconds for the fifteenth. The displayed UTC deadline translates the engine's remaining seconds; local countdown rendering does not advance authoritative state. The native engine retains its deadline and buffer, including during reload/disconnection. At expiry, the client waits for the native outcome. If new own-pool cards arrive without a matching client request, the interface identifies those engine selections. It does not invent a specific timeout cause that the SDK did not provide. Preview selection does not mark a native timeout preference or submit a pick.

Sources: [BoosterDraft passing](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage/src/main/java/mage/game/draft/BoosterDraft.java), [DraftImpl barriers/deadlines](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage/src/main/java/mage/game/draft/DraftImpl.java), [immutable player snapshot](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage/src/main/java/mage/game/draft/DraftPlayerSnapshot.java).

## Native computer seats and count evidence

Native `ComputerPlayer.pickCard` evaluates its received booster using its own accumulated deck/colors, then calls native `draft.addPick`. `TableController.endDraft` transfers each native draft player's own deck to its tournament player before construction. The native computer builder therefore uses that seat's actual picks; no human pool/deck is mirrored.

The SDK exposes the human's exact picked-instance set and requested-card observations. It does not expose per-opponent pick telemetry. Report AI seat-pick totals as **protocol-derived** from the completed native all-seats pick barrier, observed 45 rounds and retained pod size; do not describe them as independently logged per-seat choices or reveal private pools. Public opponent cards outside the human's entire pool add independent gameplay evidence. A native timeout selection is separate from an explicit human request.

Sources: [native computer drafting](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Server.Plugins/Mage.Player.AI/src/mage/player/ai/ComputerPlayer.java), [native draft-to-deck transfer](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Server/src/main/java/mage/server/TableController.java).

## Persistence and limits

WebView reload reads the same living draft. Bridge restoration uses the existing encrypted owner-bound SDK context, verifies the original engine/root seat, and consumes native reconnect snapshots with fresh client decisions. Native `User.onReconnect` resends the current draft init/update and booster. Cached requested IDs alone never authorize a pack. Restoration claims remain limited to executed cases in [DraftValidation](DraftValidation.md).

Native remaining time is rounded to seconds and delivered asynchronously. The encrypted recovery record retains the previous displayed deadline for its exact pack/pick as a conservative upper bound. Only after a fresh native callback authorizes that same pick may it constrain the new display; it cannot authorize cards or decisions, and does not carry into the next pick. Neither that display nor the local clock changes the server's deadline. A first packaged recovery check caught a roughly four-second display extension; the regression check covers delayed callbacks explicitly.

Local deck copies live in a separate `limited_deck_archives` SQLite table. The application revalidates event/player/pool ownership and quantities, then stores a copy of the selected native printings and basics without native submission. Copies are readable/exportable after engine closure; they are not live events, do not grant inventory and do not imply native deck legality. Existing constructed deck IDs/revisions and inventory are unchanged. Cold engine/app closure still ends the living event; API-process failure retains the existing fail-closed desktop policy.

Native sideboarding retains its own deadline and auto-completion/submission at expiry. Exact paper collation, arbitrary products, custom cubes, remote humans and every-card certification remain outside this slice. Original placeholder artwork remains; the next major priority is the dedicated graphical overhaul, retaining precise manual interaction and authoritative snapshots.
