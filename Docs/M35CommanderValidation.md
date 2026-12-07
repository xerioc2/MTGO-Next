# M3.5: Four-human Commander evidence

## Final C3 delivery result

The delivery ZIP, SHA-256 `6367799d1068c1fc1fb393c09b817df11a2064d9ae3a66a93b1ed93ac72cd742`, passed a separate full four-human game in `.local/m35-player-qa/2026-12-07T03-27-29-264Z`: **906 UI decisions, turn 22, three native gameplay eliminations, Human Commander 4 winning, and zero concessions/quits**. The complete run passed. Multiple attackers/blockers, 53 maximum observed battlefield objects, 71 controlled-life transitions, native commander damage text of 4 and 11 to Human Commander 3, and 197 open native view observations after elimination were recorded. The last count is observations, not unique commands.

Krenko, Tin Street Kingpin; Purphoros, God of the Forge; and Zada, Hedron Grinder reached the battlefield in this C3 game. Krenko, Mob Boss casting/tax is separate C2 evidence below, not claimed for C3's random deal. Every compared backend/frontend/supervisor/Java/XMage file and all bridge classes are byte-identical; C3 changes only gateway operator authorization and the firewall display label. Neither game certifies every commander, card or variant. Both use four actual native human sessions controlled through external desktop QA, with no Player Mode automation.

![Final C3 authoritative Commander result](Validation/M35/final-c3-commander-result.png)

## Earlier C2 game and detailed tax coverage

The earlier C2 candidate completed a naturally fought four-human Commander game on one Windows OS through the actual packaged UI: **898 accepted UI decisions, turn 23, three native gameplay eliminations, and Human Commander 2 as the authoritative winner**. No concession/quit action was submitted. This supersedes M3.4's concession-ended gameplay evidence for natural completion; it does not establish a physical four-computer game or every Commander interaction.

## Exact game and method

Archive SHA-256: `7814e35f494c4259192a94f1121387fe71bb7feebc01555e3eb2dbd5a43b8edb`. Run: `.local/m35-player-qa/2026-12-07T02-29-32-107Z`, December 6, 2026 client date (02:29:32–02:34:41 UTC December 7). Four independent authenticated profiles imported separate ordinary 100-card decks based on [Goblins](Examples/Commander/Goblins.txt), with Krenko, Mob Boss; Krenko, Tin Street Kingpin; Purphoros, God of the Forge; and Zada, Hedron Grinder as their respective commanders. The other variants move their original commander into the main deck and remove the corresponding existing main-deck card; Zada's variant removes Bolt Bend. XMage independently validates the explicit command-zone roles, printings, singleton and color identity.

Every native seat was human. External `m35-player.mjs` / `m35-natural-policy.mjs` selected only currently offered legal values and clicked visible controls. They are not packaged and do not run in Player Mode. There were no seeded hands, AI substitution for human seats, locally computed outcomes or engine test-control actions. A separate WSL guest repeated TLS/authorization checks against the LAN gateway during this run; the four desktop clients themselves remained on one OS.

| Interaction | Observed evidence |
| --- | --- |
| Opening hands / mulligans | Four private owned hands; explicit free mulligan/bottom selection by the first human; other humans explicitly kept their hands |
| Private projections | Controlled-player-first IDs, distinct human/session/deck identities, and absence of other hands' actual object IDs in each player's snapshot |
| Commander casting | Krenko, Mob Boss; Krenko, Tin Street Kingpin; and Purphoros reached the battlefield. Zada casting was not demonstrated in this candidate game. |
| Commander tax / recasting | Native Krenko, Mob Boss payment first `Pay {2}{R}{R}` at turn 15 and later `Pay {2}{R}{R}{2}` at turn 22; native text reports two plays from the command zone. These strings are copied from XMage, not independently computed costs. |
| Priority / decisions | Target, question, priority, mana, ability, choice, attackers, trigger order, blockers and amount categories exercised |
| Combat | Multiple simultaneous attackers and multiple blockers; native combat groups include four different defending player IDs across the game |
| Life / commander damage | 62 chronological changes in controlled-player life observations; native commander-damage text includes 2 and 5 damage to Human Commander 3 and 5 to Human Commander 4 |
| Elimination / continuation | Three native elimination flags. Surviving human sessions continued making legal decisions; 217 open-view observations followed the first observed elimination. This is an observation count, not 217 unique accepted commands. |
| Final result | `Human Commander 4 [0-1], Human Commander 3 [0-1], Human Commander 1 [0-1], Human Commander 2 [1-0]`, matching native match completion |

![Native recast cost and two eliminated players](Validation/M35/commander-tax-and-eliminations.png)

The inspected 1484×935 gameplay viewport had matching document/viewport width and height, with independently scrolling battlefield/control regions. This is automated layout/screenshot review, not human usability certification.

![Authoritative natural Commander result](Validation/M35/natural-commander-result.png)

## Evidence limits and separate checks

The combined run's **overall `passed` is false** because a post-game **Use a New Player Code** check read an older already-used code before the asynchronously issued new code appeared. The native game had already finished, its result assertions and four result screenshots had passed, and all 898 decisions/result metadata were retained. The failure was not changed to a pass. A corrected, focused packaged pairing check subsequently passed with a fresh code, distinct identity and unchanged imported deck. [Desktop validation](M35DesktopValidation.md) identifies each run separately.

The primary natural game targeted Human Commander 3 with `Select any target`; starting-player and defender selection must not be counted as spell targets on additional players. A separate C2 run, `.local/m35-player-qa/2026-12-07T02-49-59-151Z`, passed **270 UI decisions** of supplemental coverage: Human Commander 3 selected **Human Commander 1** for `Goblin War Strike` (`Select a player or planeswalker`) and **Human Commander 4** for `Fireblast` (`Select any target`). Native priority/stack responses followed. That owned game was deliberately stopped after target coverage, **incomplete and without a winner**; it is not a second completed Commander game. The first supplemental attempt failed during native player startup before any table, and its wrapper aborted finalization; verified owned processes were closed before the fresh run. That startup failure's underlying cause remains unproven.

The earlier 0.10.0 pilot completed 1,201 decisions through turn 39 with all four commander names observed, but is not promoted to 0.11.0 artifact evidence. No forced concessions replace unobserved cases.

Four-player reconnect/fault recovery, every commander/card, backgrounds/partners/companions in human network play, native X-mana emission, full rollback and human Limited events remain separate coverage gates. Existing offline Commander evidence and M3.4's explicitly concession-based fault tests remain preserved.
