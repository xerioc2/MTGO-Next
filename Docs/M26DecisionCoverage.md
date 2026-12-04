# M2.6 decision coverage

All legal object IDs, modes, costs and numeric constraints still come from XMage. The test player's choice policy can prefer an offered response; it cannot manufacture a response or determine legality. The pinned runtime, existing M2.3/M2.4 fixture coverage and limits remain documented in [M2.4 rules coverage](M24RulesCoverage.md).

## New native selection support

Real blue-control play exposed a card-ordering decision with `GameClientMessage.getTargets() == null`. XMage provided its cards through `CardsView1`. Inspection of the native `HumanPlayer` card-choice implementation also established that `options.possibleTargets` can restrict that list to eligible IDs. Treating every displayed search card as selectable would be incorrect.

`DecisionSelections` uses explicit native targets first, then the native `possibleTargets` set, and only uses card-list keys for unconstrained card ordering/ability queries that have no `chosenTargets` eligibility contract. Explicit empty sets remain empty. Native search decisions with no eligible IDs remain empty; the bridge never substitutes a guessed list. A regression check verifies this precedence, including an unavailable card present in the displayed native list.

The normalized decision can include viewer-authorized candidate cards with zone `choice`, unknown owner/controller, and only explicitly selectable or selected IDs. They are not inserted into the battlefield, hand or library, do not change zone counts and disappear when the decision changes. .NET validates eligibility and hidden fields recursively; Angular renders these candidates using the existing inspectable DOM card component.

Stack, graveyard and exile choices use names only when the authorized native public view already exposes them. Face-down/hidden identity guards apply to those labels too. There is no opponent-hand or general library dump.

## Coverage inventory

| Native interaction | Current handler / evidence scope |
| --- | --- |
| Repeated priority, spell/permanent activation | Native `GAME_SELECT`, player-filtered `CanPlayObjects`; existing full-match tests and M2.6 repeated matches |
| London keep/mulligan/bottom | Native question and card-target callbacks; retained M2.5 tests |
| Mana ability, pool and colored/generic/hybrid payment | Existing ability/mana callbacks and M2.3 native tests |
| Phyrexian life payment | Native Noxious Revival and Surgical Extraction fixture passed two offered life payments; authoritative player life became 16 |
| Ordinary and repeated target slots | Native `GAME_TARGET`, explicitly offered/selected UUIDs, optional finish/removal; retained M2.4 target fixtures |
| Card ordering and scry | New native card-list/eligibility handling; real Opt/Serum Visions blue-control preflight |
| Search/shuffle; graveyard/exile choices | Evolving Wilds basic-land search in mill; complete Surgical Extraction searches across graveyard, hand and library, with exact known library/graveyard instances exiled |
| Keyed/string choices and modal questions | Existing keyed choices plus actual Cryptic Command `GAME_CHOOSE_ABILITY` mode UUIDs: tap opposing creatures and draw, native minimum two selections, payment and resolution |
| Alternative casting cost | Mill preflight selected XMage's offered `{0}` Archive Trap cost four times; no local alternative-cost eligibility test was added |
| Trigger ordering and optional replacement | Existing native trigger/choice handlers; M2.4 Rest in Peace/Leyline/Wheel competing replacement fixtures |
| Combat selections, damage ordering/amounts | Existing attacker/blocker, target and bounded scalar/vector amount contracts; M2.3/M2.4 actual combat fixtures |
| Sideboarding across bridge failure | New native table decision independent of GameView; same pool conservation, strict generation/table/player/revision binding and native `submitDeck` |
| Legacy `GAME_PLAY_XMANA`, pile decisions | Unsupported; fail closed. Existing scalar X-cost callbacks are a separate supported contract. |
| Arbitrary custom card, multiplayer/draft decisions | Uncertified or unsupported. No claim of complete XMage card coverage. |

## Representative saved decks

New seeds are idempotent, preserve existing saved decks and use real names with original placeholder artwork. Both seats initially receive the selected list, with the computer deciding its own play/sideboard. XMage validates Modern legality and the actual implemented printing before starting.

| Deck | Mainboard (60) | Sideboard (15) |
| --- | --- | --- |
| Existing red starter | 24 Mountain; four each Raging Goblin, Goblin Piker, Hill Giant, Lightning Bolt, Shock, Lava Axe, Volcanic Hammer, Incinerate, Spark Elemental | 7 Mountain; 4 Shatter; 4 Goblin Balloon Brigade |
| Blue control starter | 24 Island; four each Counterspell, Mana Leak, Cancel, Unsummon, Opt, Serum Visions, Wind Drake, Air Elemental, Horned Turtle | 7 Island; 4 Negate; 4 Dispel |
| Mill starter | 12 Island; 8 Swamp; 4 Evolving Wilds; four each Hedron Crab, Ruin Crab, Tome Scour, Mind Sculpt, Glimpse the Unthinkable, Archive Trap, Surgical Extraction, Opt, Thought Scour | 7 Island; 4 Negate; 4 Dispel |

Automated strategy is intentionally simple and can make weak choices, including countering its own offered spell or attacking with a Crab. An engine-accepted action is not evidence of strategic quality. Initial mill-policy cancellation of Surgical Extraction's mana payment was a test-policy loop, corrected by selecting the actual offered phyrexian-life choice; it was not an invented engine action.

Passing a named deck does not establish that every card/mode/alternative cost in that deck was drawn and exercised. Final coverage must be read alongside actual prompt/action records and the unresolved-mechanism list. No separate Magic rules engine or frontend renderer was introduced.

The initial mill/computer preflight reached Game 3 before a native priority query stopped arriving. The server thread was waiting in `HumanPlayer.priority`, while the bridge had only an informational callback and a submitted decision. This is a missed-decision synchronization limitation; the exact upstream delivery cause is unresolved. Native bridge reconnect recovered the same game and a fresh decision without replay. The submission watchdog now also expires an observed informational callback when no new decision arrives, keeping controls disabled with an uncertainty message. The stalled preflight is excluded from completed-soak match totals, and mill is not included in the continuous red-deck run.

## Executed focused fixtures

`m26-modal` uses the existing native Freeform Unlimited fixture mechanism with a configured 34-card opening hand from 36 normally shuffled cards. The viewer actually plays Mox Sapphire/Black Lotus, chooses the supplied Blue mana option and casts Cryptic Command. XMage supplies two successive mode UUID queries. The driver selects the offered tap and draw labels; native payment resolves the card into the graveyard and reduces the viewer's library by one. This verifies a real two-mode spell, not every mode combination or modal card.

`m26-phyrexian` also uses 36 cards/34 opening cards. Two actual Lightning Bolts establish known graveyard instances. Between them, Noxious Revival returns the first Bolt to the library through a legal engine action; no fixture code inserts or orders library cards. Surgical Extraction then targets the second Bolt. Both native phyrexian life choices are accepted, producing authoritative life **16**. The native search queries offer eligible Bolts in graveyard, hand and library; the bridge excludes other cards present in the native displayed list. The exact known graveyard and library Bolt UUIDs appear in public exile after resolution, and library count changes **2→1**. The effect follows the native shuffle path. The user-visible hand/library are never reconstructed locally.

Both fixtures passed through real Angular controls with zero page errors, duplicate-command checks, card inspection, reduced motion and the 390 px layout check. They are isolated Freeform regressions, not Modern deck legality claims or additional completed-soak games. Repeat them through `scripts/Test-M26.ps1 -SkipSoak`.
