# M3.3 — General player decisions

The portable 0.9.0-alpha.1 slice implements generalized native choices and a separate consent lane. [Executed gameplay validation](M33GameplayValidation.md) binds results to exact artifacts. Passing a contract test does not certify arbitrary cards.

## Boundary and native inventory

The pinned distribution remains XMage 1.4.63-V2, built 2026-11-17 17:59; original archive SHA-256 `b6f5d182aafd40e531e05647a15245456ff9e7e3d5ef684cd946af397150f191`. Inspected source: `3094d3759325641498c084f912e33b2149e65143`. That source revision is not a verified binary Git SHA. The existing [complete callback and format inventory](XMageCapabilityMatrix.md) enumerates all 43 callbacks, 52 validators, 17 game types and 21 tournament types. Availability remains partial or unavailable.

`NativeDecisionRegistry` partitions every pinned native DIALOG into ten normal query handlers, one sideband request handler, or an explicit unsupported pause. `GeneralChoiceChecks` and `NativeDecisionChecks` verify this partition and the new contracts. `GAME_ERROR` still closes live controls. Normal informational callbacks do not erase a pending decision.

## Rules queries

Each normal query opens a fresh opaque decision ID bound to owned game/player/session and snapshot revision. Java retains the exact offered native values. .NET accepts only normalized player-visible snapshots. Angular emits an explicit command for a clicked offered action. Stale commands and stale search windows are rejected. A submitted response is not replayed when its result is uncertain.

| Native callback / source contract | Java response and normalized contract | Player control / cancellation | Evidence and limits |
| --- | --- | --- | --- |
| `GAME_ASK` / `HumanPlayer` → `GameSessionPlayer.ask` | Offered boolean → `question` | Explicit yes/no, including mulligan | Existing real games; no automatic keep/pass |
| `GAME_SELECT` / native select/priority/combat queries | Offered UUIDs / boolean → priority, attackers, blockers | Visible objects or equivalent options; native finish/pass; native selected combat objects may be removed/reassigned | Existing constructed and Commander games; some category labels use native prompt text |
| `GAME_TARGET` / native target loops | Native possibleTargets / CardsView1 / chosenTargets → target or triggerOrder; candidates are separately authorized | Card/player/zone groups, visible highlights, count already selected; removal and finish appear only if native contract permits | Multiple target groups are successive native decisions; response cardinality 1 is not the spell's total target count |
| `GAME_CHOOSE_ABILITY` / `AbilityPickerView` | Exact ability UUID → ability | Explicit offered ability; no invented generic cancel | Alternative-cost / activation variants require their own observed evidence |
| `GAME_CHOOSE_CHOICE` / `Choice` | Exact native string/key → choice | Searchable reusable options; optional native empty-string cancel | Large native sets now publish at most 40 options per window; see below |
| `GAME_CHOOSE_PILE` / `GameClientMessage` | Two authorized CardsView groups → pile; first/second boolean | Inspect either pile, then explicitly select it; no invented cancel | Existing Fact or Fiction desktop evidence; not arbitrary pile counts |
| `GAME_GET_AMOUNT` | Native min/max → integer amount | Explicit bounded integer and confirm; native cancel only when offered | X amounts do not establish X-mana callback coverage |
| `GAME_GET_MULTI_AMOUNT` | Native row/total bounds → exact native vector string | Explicit values and confirm; sum/row bounds checked | Contract and existing native-fixture evidence; uncommon variants remain partial |
| `GAME_PLAY_MANA` | Native payable objects / displayed ManaTypes → mana | Tap offered sources, choose native pool mana, native cancel | No browser mana solver; choices may lead to further native prompts |
| `GAME_PLAY_XMANA` | Same native source/pool gestures and verified boolean confirm/cancel | Manual confirm/cancel | Implemented, separately unobserved; investigation below |
| `SIDEBOARD` / owned `TableClientMessage` | Existing role-aware temporary deck submission | Explicit edits and confirm; native validation/conservation | Saved deck is unchanged; event construction stays in the event lane |

`GameDecision.NativeMethod` records the actual callback on new native queries. Optional native submessages are bounded plain text. Neither field generates game actions. Reusable `DecisionOptions` groups offered player/zone choices, preserves typed search across clock-only snapshots, and keeps native cancellation visible. Decorative state and authoritative state remain independent.

The audit also found that native default `UserData` enables auto-target level 1, automatic trigger order, remembered replacement settings and automatic mana-pool spending. Controlled sessions supply `ManualPreferences` through `Connection.setUserData` before login: auto-target level 0, no automatic trigger order/replacement answers/mana-pool spending/first-mana ability/priority preferences, empty skip-step preferences, explicit graveyard ordering and empty-pool confirmation. The verified `SessionImpl.connectStart` login contract forwards that data before reporting connection completion, including restored sessions. Explicit native computer seats retain their own behavior. Earlier build evidence must not be interpreted as proof that those default preferences were disabled.

## Large choices

A native card-name choice can contain tens of thousands of strings. Publishing a full action/button for every name was unbounded and could exceed the existing SSE projection limit. `ChoiceWindow` retains up to 100,000 native offers privately and publishes windows of 40. Search and previous/next operations are authenticated read-only projection changes: same native query/decision ID, new snapshot revision, no engine response. Selecting a result sends only its retained native value. A result from an old window is not currently allowed. No arbitrary free-text card answer is accepted.

The 2,000,000-character .NET SSE guard and native serialization quotas are unchanged. Optional cancellation remains available outside the paged result set. Native remember/automatic-answer preferences are not enabled. Specialized `Choice.isChosenSpecial` encodings are not invented as universal empty special actions.

Real Pithing Needle validation exposed an earlier native transport boundary: the actual native database supplied **33,647 names**, producing a **252,073-byte compressed probe message** that was rejected by the unchanged array filter. The same native choice round-tripped uncompressed in **643,423 bytes**. This isolated metadata probe used a copy of the closed owned test's native card database and omitted a live GameView; those are probe sizes, not complete live callback sizes.

`Prepare-XMageChoices.ps1` verifies the pinned original `GameSessionPlayer.java` SHA-256 `44e4152411b8a3a029b8a669edefeca394beec163e569a8ff4584c836815a986` and changes only `chooseChoice`'s callback constructor to the already-supported `ClientCallback(..., false)` option. Native choices are delivered uncompressed between local Java processes; the bridge still publishes bounded JSON windows. Original jars, legal values, game rules and serialization quotas remain unchanged. `choice-runtime-correction.json` records the exact rebuilt source. `ChoiceTransportChecks` covers the rejected compressed shape and accepted unchanged raw-native values. Final packaged gameplay evidence is recorded separately below/in the validation report.

## Sideband native consent

`USER_REQUEST_DIALOG` uses `UserRequestMessage`, unlike `GameClientMessage`. The verified native Swing path calls `MageFrame.sendUserReplay`, which dispatches supplied native actions. A null action dismisses the request without an RPC. `GameSessionPlayer.requestPermissionToSeeHandCards` supplies an Accept action and null Reject action; native rollback voting supplies accept/deny actions.

The bridge accepts only current owned-game requests and retains at most four. It projects bounded text and button IDs; native related-user UUIDs and action enums stay private. Only the verified hand-grant and rollback-vote actions are dispatchable. Client-management actions remain explicitly unavailable. No request response replaces, submits or acknowledges the active rules decision. Responses have their own one-use command IDs, ownership/revision checks, bounded receipts and uncertainty states.

Hand requests start blocked, matching the native default. The player may explicitly allow/block requests using verified `updatePreferencesForServer(UserData)` while retaining the manual settings above. Allowing requests is not granting visibility. An explicit privacy operation dispatches verified `REVOKE_PERMISSIONS_TO_SEE_HAND_CARDS` for the authenticated native player's own game. The request contains no arbitrary native action or other player's ID. The player can revoke earlier hand grants even after a bridge restart. Sent means transport dispatch, not confirmed engine acceptance. Opponent hand objects remain excluded from MTGO Next's snapshots regardless of permission requests.

Rollback consent support does not implement initiating a rollback, certify rollback recovery, or replay prior actions. Client-management dialogs and unsupported request actions remain unavailable. Recovery does not resurrect old request buttons.

## Separate X-mana investigation

Recursive class-reference scanning of the installed server's jars, including plugins, found `firePlayXManaEvent` / `playXManaEvent` references only in `Game`, `GameImpl`, `PlayerQueryEvent` and `PlayerQueryEventSource` in `mage-1.4.63.jar`. No installed card/cost caller was found by this scan. The native delivery path exists: GameController → GameSessionPlayer → GAME_PLAY_XMANA → native GamePanel. This is evidence of a dormant-looking emitter in this pinned binary, not proof about every XMage release or reflective path.

Actual Fireball gameplay delivered GET_AMOUNT followed by PLAY_MANA. That is not GAME_PLAY_XMANA coverage. No fabricated emitter or local rules simulation is used to claim coverage.
