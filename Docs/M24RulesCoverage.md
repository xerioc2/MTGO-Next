# M2.4 rules coverage

All “verified” gameplay below uses the local installed XMage engine through Angular → .NET → Java. Test policies select only offered answers. Assertions inspect exact IDs, native phases, stack contents, life, counters and zones; card-name-only graveyard matches are insufficient.

## Combat

| Mechanic | Verified scenario and contract |
| --- | --- |
| First strike | Fervent Champion, two blockers, native `First Combat Damage` followed by `Combat Damage` |
| Double strike | Equipped/enchanted Swiftblade Vindicator deals damage in both native steps |
| First strike against double strike | Fervent Champion kills the 3/1 Vindicator in the first step; no second-strike damage from the dead creature |
| Trample | Ball Lightning and two blockers; engine-computed remainder damages the defending player |
| Deathtouch + trample | Vindicator/Collar/Rancor: engine-supplied blocker bounds allow one per blocker and engine-computed player remainder |
| Lifelink | Life rises on damage in both steps; prevention fixture does not manufacture damage/life changes |
| Vigilance | Actual attacking Vindicator remains untapped |
| Multiple blockers/distribution | `CombatGroupView`, offered declarations and `GAME_GET_MULTI_AMOUNT`; exact blockers' zones checked |
| Damage modification | Rancor's engine-supplied +2 power and granted keywords; equipment adds real abilities |
| Prevention | Fog resolves before damage; combatants remain undamaged and defender loses no life |

The installed engine did not request a separate legacy blocker-order dialog in these fixtures. We render its groups and explicit damage vectors, rather than creating an ordering rule. Numeric bounds and total ranges are supplied by XMage; no minimum-lethal or trample algorithm exists in TypeScript/C#.

## Targeting

- Arc Trail verifies distinct target slots and ordered submitted choices, then authoritative resolution against both, one, or no remaining legal targets. Invalidating Bolts and targets in graveyards are observed while Arc Trail remains on the stack before asserting its result.
- Common Bond verifies that a UUID can be offered again in a different slot. The application does not prohibit or invent repeated targets. Actual counters and characteristics are checked.
- Rolling Thunder verifies X, selection removal, reselection, a second target, explicit completion, bounded distribution and resolution. Current `chosenTargets` produce removal actions, matching verified native `HumanPlayer` target loops. New/stale/wrong-owner decisions still fail closed.
- Optional finish/cancel exists only where supplied. An independent target slot can complete automatically; no unsupported generic back/cancel command is added.

`GameClientMessage` carries target candidates, a required flag, selected IDs and a textual prompt. Its numeric min/max fields belong to amount constructors and are not populated as universal target bounds. Global target-slot order, exact remaining selections across slots, and a universal cast-abort operation are not exposed by that DTO. We show the native message/counts when present and state whether this prompt still requires a selection. Adding structured slot/min/max/history would require an upstream DTO extension in `GameController`/`GameClientMessage` and a normalized optional field; reading card text is not a valid substitute.

## Competing replacements

Verified source `HumanPlayer.chooseReplacementEffect` constructs a required keyed `Choice`, sets “Choose replacement effect to resolve first,” fires `GAME_CHOOSE_CHOICE`, and consumes `sendPlayerString`. `CallbackClientImpl` forwards the same `Choice` to the native UI. The installed binary signatures and two actual games confirm this path.

Rest in Peace and Wheel of Sun and Moon apply to the same graveyard transitions. In independent runs the affected player chooses each offered label through Angular, with binding to the current decision. Exile and library-count outcomes differ as expected. Both Shock and Doomed Traveler are checked; neither outcome creates a death token. Keys and persistent ordering preferences stay out of browser contracts. This covers a real competing zone replacement, not every replacement category/controller arrangement.

## Still unsupported or uncertified

`GAME_PLAY_XMANA`, `GAME_CHOOSE_PILE`, sideboarding and arbitrary special actions remain inactive rather than inheriting old actions. Restricted mana, multiplayer/range/planeswalker/battle attack targets, arbitrary prevention/replacement chains, control-changing ownership, full hidden/revealed/command-zone interactions and native session restoration need additional fixtures/contracts. Current exile owner/controller IDs remain empty. Card counters/attachments are normalized from authorized visible views; this does not certify every counter or attachment mechanic.

The [executed report](Validation/XMage-M24-2026-12-03.json) records which runs passed and their native evidence. [M2.3 coverage](M23DecisionCoverage.md) is historical and is superseded here for the newly verified mechanics. No claim is made to complete Magic or upstream test-suite coverage.
