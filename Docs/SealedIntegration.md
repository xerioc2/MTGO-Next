# Native Sealed integration: M3.0

MTGO Next retains Angular DOM, the .NET API, the optional authenticated Java bridge and its local XMage server. Sealed is a native tournament: XMage generates each entrant's boosters, constructs computer decks, validates submissions, pairs rounds, runs matches and supplies standings. The application does not create random packs, calculate winners or turn a constructed deck into a Sealed pool. [Executed validation](SealedValidation.md) is the authority for tested products, seats, matches and complete events.

## Pinned contracts

The unchanged original distribution is **1.4.63-V2 / 2026-11-17 17:59**, archive SHA-256 `b6f5d182aafd40e531e05647a15245456ff9e7e3d5ef684cd946af397150f191`. All 86 original jars remain pinned. Inspected source revision `3094d3759325641498c084f912e33b2149e65143` is separate; the binary distribution's exact Git revision remains unknown.

| Purpose | Verified native contract | Client use |
| --- | --- | --- |
| Create/register/start | `createTournamentTable(room, TournamentOptions)`, `joinTournamentTable`, `startTournament` | Owner creates Sealed Swiss; one human and native `COMPUTER_MAD` seats |
| Tournament subscription | `START_TOURNAMENT` with tournament ID and `TableClientMessage` root table/player; `joinTournament` | Establish an event/player binding before a game exists |
| Native booster generation | `SealedSwissTournament.nextStep`: open boosters, construct, compete, winners; `TournamentImpl.openBoosters` | Six configured native set boosters for each entrant independently |
| Construction | `CONSTRUCT` / `TableClientMessage.getDeck()` | Only this human's `DeckView` becomes the event pool |
| Pool identity | `DeckView` contains `SimpleCardsView`, holding `SimpleCardView` instance UUID, set and collector number | Resolve only received printings against native metadata; no global-catalog additions |
| Native validation | `submitDeck(table, DeckCardLists)` and native `Limited` validator | Native minimum 40; reject errors are shown, not silently corrected |
| Match handoff | `START_GAME` contains current subtable, parent tournament table and player | Bind a real tournament submatch to existing battlefield snapshots/commands |
| Limited sideboard | `SIDEBOARD`, limited flag and parent/current table IDs | Reopen the event editor with native main/side allocation |
| Standings/rounds | `getTournament`, `TournamentView`, player views and round/game views | Show native points, states, game results and end time; no local standings algorithm |

The initial offered policies are two entrants/one Swiss round or four entrants/two Swiss rounds, best-of-three matches, and M10 or M15 six-booster configurations. These are explicit event configurations within the engine's advertised range; they are not certification of every set/product or paper collation. Consult validation for each actual evidence tier.

Sources: [Sealed Swiss](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Server.Plugins/Mage.Tournament.Sealed/src/mage/tournament/SealedSwissTournament.java), [Sealed Elimination](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Server.Plugins/Mage.Tournament.Sealed/src/mage/tournament/SealedEliminationTournament.java), [TournamentImpl](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage/src/main/java/mage/game/tournament/TournamentImpl.java), [TournamentOptions](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage/src/main/java/mage/game/tournament/TournamentOptions.java), [LimitedOptions](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage/src/main/java/mage/game/tournament/LimitedOptions.java), [Limited validator](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Server.Plugins/Mage.Deck.Limited/src/mage/deck/Limited.java).

## Native defaults and the construction correction

`TournamentOptions` does not initialize its password string. Omitting `setPassword("")` caused the first isolated probe's native table-view construction to fail. The client now initializes this required option explicitly; it does not disable authentication or admin protections.

The installed `TournamentSession` has a distinct confirmed defect: `setupTimeout(0)` creates no future, but `construct` dereferences that future to report its delay. Source and installed bytecode both show it. A narrowly scoped compiled correction changes just that expression to report zero when the future is absent. This honors the native zero-time option and prevents automatic human deck construction on an initial construction timer. No booster, deck, combat, match or winner rules were changed.

`scripts/Prepare-XMageLimited.ps1` verifies the original normalized source SHA-256 `991c0fb98ac87ae70672738283bcd4fe48ed19e88e3f79c7a2d8a728b1250912`, applies exactly one replacement, compiles the single server class and embeds its before/after provenance in the bridge jar. Generated/downloaded source stays under ignored `.local`; original jars are never modified. The server's existing classpath places that jar first. A real two-entrant event with construction time zero delivered a 90-card pool, rejected an empty deck, accepted pool cards/basic lands and started a native submatch.

This correction uses the separately inspected source, not a claimed verified binary Git SHA. Native regression and actual event evidence accompany it. Existing per-message serialization limits and the correction for cumulative stream quotas are unchanged. MIT notices and existing redistribution-review limitations remain; nothing is publicly released.

The first construction-recovery attempt also identified a client-side probe-name error: the temporary username exceeded the configured native maximum of 14 characters. The event probe now uses a 12-character name; the server constraint was preserved. The failed attempt remains separate evidence, not a recovered or completed event.

Native match sideboarding retains its separate server time limit. At expiry, native `TableController.autoSideboard` calls `MatchPlayer.autoCompleteDeck` and submits for unfinished seats. The editor shows the reported time, without a local countdown; submit explicitly before that native deadline. Every validated sideboard change was explicit. Unlimited sideboarding is not provided. The client does not run a human strategy. Initial Sealed construction is unlimited with the correction above.

## Pool construction and opponents

`LimitedLane` is a transfer/ownership boundary. It groups authorized physical pool instances by exact set/collector printing, supplies native costs/types/colors/rarity/rules/power/toughness, and permits explicit main/side allocation. Unused pool copies remain in the sideboard. Standard basic additions use native Basic Land metadata for the selected set. Added basics remain separate from generated copies even when they share the same printing. Arbitrary catalog IDs, excess copies, duplicated row answers and another player's context are rejected. The adapter's resource limit is 1,000 total pool/additional-basic cards, with at most 250 additions per offered basic printing; these are disclosed client bounds, not Magic deck rules.

The native validator remains final for deck legality. The application counts cards/curve/colors for editing and enforces pool ownership; it does not implement a parallel Limited validator. An explicit Save stores event edits without submitting a deck or adding inventory/saved constructed decks. Validate and submit sends the human's choices to XMage. Rejected lists stay editable with the native explanation.

`TournamentImpl.openBoosters` creates a different `Deck` and generates boosters for each tournament player. Native `ComputerPlayer.construct` uses its own sideboard pool, native card ratings, native Limited deck builder and native submission. The bridge never copies a human deck into these computer seats or projects their private construction data. Public opponent cards observed during actual play and the applicable evidence distinguish this from mirror-deck constructed testing.

Sources: [ComputerPlayer](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Server.Plugins/Mage.Player.AI/src/mage/player/ai/ComputerPlayer.java), [LimitedDeckBuilder](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Common/src/main/java/mage/utils/LimitedDeckBuilder.java), [TournamentSession](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Server/src/main/java/mage/server/tournament/TournamentSession.java), [TableController validation](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Server/src/main/java/mage/server/TableController.java).

## Combat gestures discovered by Sealed testing

Two earlier M10 candidates exposed a general bridge gap with Jackal Familiar: after selecting a creature, its tapped state could remove it from `POSSIBLE_ATTACKERS`, leaving only confirmation even when XMage rejected the declaration. The native `HumanPlayer.selectAttackers` loop also accepts already-declared attacker UUIDs to remove them. The bridge now offers that gesture from the viewer's own native combat/battlefield intersection. Blocker reassignment uses the corresponding native UUID gesture; XMage decides whether it removes a blocker or opens a combat-group choice. No card-specific legality or attack rule was added.

`GAME_INFORM_PERSONAL` carries a player-specific `GameClientMessage`. Current-game feedback is now sanitized, bounded to 2,048 characters and displayed beside the manual decisions and in the log. Foreign-game feedback is rejected. Selecting or correcting combat remains manual in Player Mode; only the external QA strategy selects or undoes declarations during tests. Earlier failed candidates remain separate from final-artifact results.

Sources: [HumanPlayer combat selection](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Server.Plugins/Mage.Player.Human/src/mage/player/human/HumanPlayer.java), [GameSessionWatcher personal feedback](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Server/src/main/java/mage/server/game/GameSessionWatcher.java), [Swing callback handler](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Client/src/main/java/mage/client/remote/CallbackClientImpl.java).

## Results and availability

A match result does not complete the event. Only native tournament end time and standings promote the event to finished. Explicit owned-table closure reports terminated without inventing a winner. Later native callbacks cannot turn a deliberately terminated UI event into a claimed successful completion.

Other tournament types, Draft/Cube, arbitrary products, remote human registration and cold-engine event restoration remain outside this slice. Existing unsupported dialogs and the unobserved separate X-mana callback remain in the capability matrix. See [Limited architecture](LimitedArchitecture.md), [validation](SealedValidation.md) and the [next Draft/Cube plan](LimitedImplementationPlan.md).
