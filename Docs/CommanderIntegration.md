# Commander integration: M2.9

The portable 0.5.0 alpha adds local Commander through the existing .NET/Angular/Java architecture. It uses the installed XMage Commander validator, game classes, native computer players and player-specific views. It does not implement Commander rules or expose remoting/Java objects to the browser. [Executed validation](CommanderValidation.md) distinguishes complete games, initialized variants, rejected lists and remaining gaps.

## Verified native contracts

The pinned runtime remains **1.4.63-V2 / 2026-11-17 17:59**, archive SHA-256 `b6f5d182aafd40e531e05647a15245456ff9e7e3d5ef684cd946af397150f191`, with all 86 jars verified. Inspected source revision **3094d3759325641498c084f912e33b2149e65143** is separate: the binary's exact Git SHA is still unknown. Public binary signatures and actual games were checked rather than assuming current upstream behavior.

| Purpose | Native contract used | Client scope |
| --- | --- | --- |
| Standard Commander validation | `Variant Magic - Commander` | Explicit commander/background/companion regions; native final validation |
| Two-player game | `Commander Two Player Duel`, two seats | Standard Commander validator and native default 40 life; this is not the separate Duel Commander ban list |
| Multiplayer game | `Commander Free For All`, native range 3-10 | Initial UI offers four seats, one manual human and three native computers |
| Other variants | Duel, Centurion, MTGO 1v1, Freeform, Penny Dreadful, Oathbreaker/Brawl validators/types exist | Unavailable until separately implemented and tested |
| Computers | `PlayerType.COMPUTER_MAD` through existing table join | Native AI controls only its own seat; computers currently use a copy of the chosen deck |

`MatchOptions` selects the native validator/game type, all-player range and multiple-defender combat. Commander uses one game to win; constructed retains best-of-three. Native defaults provide life totals and game rules. The current setup retains London mulligans with the native option's default free-mulligan count; a format-aware free-mulligan settings workflow is not yet implemented. This setting is a known gameplay-policy limitation, not a locally implemented mulligan rule.

Sources: [Commander validator](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Server.Plugins/Mage.Deck.Constructed/src/mage/deck/Commander.java), [AbstractCommander](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Server.Plugins/Mage.Deck.Constructed/src/mage/deck/AbstractCommander.java), [CommanderDuelMatch](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Server.Plugins/Mage.Game.CommanderDuel/src/mage/game/CommanderDuelMatch.java), [free-for-all type](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Server.Plugins/Mage.Game.CommanderFreeForAll/src/mage/game/CommanderFreeForAllType.java).

## Saved deck roles and import/export

`DeckEntry.Role` is additive and optional. Existing entries keep the exact meaning of `Sideboard`; no destructive schema migration or card-ID replacement occurs. Regions are main, sideboard, commander, background and companion. The editor permits multiple commander entries, shows native color identity, edits each region independently and preserves roles through save/load/duplicate/export/import. It does not silently fix illegal lists or enforce a universal one-commander assumption.

Use explicit headers, for example:

```text
Commander
1 Rograkh, Son of Rohgahh
1 Kediss, Emberclaw Familiar

Deck
98 Mountain
```

`Background` and `Companion` headers are also preserved. Qualified set/collector printings retain their identities. A plain native `.dck` sideboard remains a sideboard on import: assign its special roles explicitly before starting Commander. Filenames, legendary type lines and sideboard position do not silently assign a commander.

The native `DeckCardLists` object has only main/sideboard lists and no commander field. Its Commander validator and `GameCommanderImpl.init` explicitly interpret native sideboard cards as commanders and an optional companion. The isolated bridge performs that verified transfer mapping after explicit role checks. Native metadata checks Background/Companion classification; the engine validates commander eligibility, color identity, singleton/size restrictions, legitimate exceptions and pair legality. Companion-ability commanders in some multi-role configurations are ambiguous in the pinned native encoding and are rejected with an explanation.

The inspected native validator delegates pairing to Partner, Partner variants/Partner With, Choose a Background and Doctor's Companion validators. The shared role interface can represent those candidates. Only variants named in the validation report have actual desktop evidence; this is not certification of every pairing, Background, Doctor, exception card or companion restriction.

## Command-zone play and Commander information

The bridge projects only authorized `PlayerView.getCommandObjectList()` objects through explicit typed constructors and a field whitelist. A key native detail is that `CommanderView` does not populate its inherited `getZone()` field. Command-list membership is the verified source; using `getZone()==COMMAND` hid actual commanders and was corrected before acceptance.

Command-zone cards use the same generic inspection, offered UUID selection, ability/mode choice, mana, target and priority components as other cards. Commander replacement questions and additional casting costs come directly from native decisions. No local tax, damage, eligibility or replacement engine exists.

The native `CommanderInfoWatcher` adds public play-count and combat-damage annotations to card rules. These are exposed verbatim as text after markup removal in inspection and **Engine Commander information**. There is no separate structured commander-damage matrix in the current public view. The client must not compute that matrix from combat visuals or presume an eliminated player's cause of loss.

Sources: [GameCommanderImpl](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage/src/main/java/mage/game/GameCommanderImpl.java), [CommanderView](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Common/src/main/java/mage/view/CommanderView.java), [native replacement effect](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage/src/main/java/mage/abilities/effects/common/continuous/CommanderReplacementEffect.java), [CommanderInfoWatcher](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage/src/main/java/mage/watchers/common/CommanderInfoWatcher.java).

## Separate X-mana investigation

`GAME_PLAY_XMANA` remains a recognized but gameplay-unverified legacy callback. The native client/server feedback contracts still exist. A static direct-reference audit of the **exact 86 pinned jars / 62,040 classes** found **zero direct call sites to `firePlayXManaEvent`**. The method/interface declaration and callback plumbing are not proof that a card invokes it. The audit does not exclude reflective invocation or establish behavior for other versions.

Short actual X-spell regressions exercise `GAME_GET_AMOUNT` and ordinary mana payment instead. No artificial callback was injected to claim a gameplay pass, and the real-engine X tests are recorded separately in [validation](CommanderValidation.md). Keep the separate callback partial/unobserved until a genuine reachable native scenario is found.

## Limits and next work

Commander remains partial. Current scope is local two/four-seat standard Commander with a single manual human. No remote humans, alternate Commander format workflows, configurable per-computer deck selection, fully structured damage matrix, every-card certification or reverse-turn-order view flag is claimed. Some native target groups expose only a boolean cancel/finish gesture rather than complete total-selection bounds; the engine prompt remains authoritative and exact optional/minimum variants need broader coverage.

The existing serialization correction, protected session restoration, hidden-information guards, strict local transport and mock/constructed functionality remain. See [multiplayer architecture](MultiplayerArchitecture.md) and the [next Limited plan](LimitedImplementationPlan.md). No multi-hour soak or public release is part of this milestone.
