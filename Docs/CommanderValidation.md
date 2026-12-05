# M2.9 Commander validation

Final local artifact: **MTGO Next 0.5.0-alpha.1, Windows x64 portable**, 393,133,879 bytes. SHA-256: `3c1accf35a9ceffe5c0f598d4efd5d2c83639f5b640dbef8d5296668e3966cac`. Path: `C:\Users\xerio\mtgo2.0\.local\portable\20261205T190137Z-72fd85\MTGO-Next-0.5.0-alpha.1-win-x64-portable.zip`. No push or publication occurred.

The exact extracted EXE was exercised through Playwright Electron with developer tools removed from the child PATH/environment. Human gameplay commands clicked current native-offered controls in Player Mode; native computers controlled only their own seats. These are AI-driven tests, not human usability certification or a clean-Windows-VM test.

## Exact final artifact gameplay

| Seats | Native deck validation | Player-specific state | Manual UI decisions | Result tier | Decisions | Native result |
| --- | --- | --- | --- | --- | --- | --- |
| 2 | Yes | Yes | Yes | Complete native game | 202 | XMage computer 1 [1-0], next_p_813f74 [0-1] |
| 4 | Yes | Yes | Yes | Complete native game | 416 | XMage computer 2 [1-0], XMage computer 3 [0-1], XMage computer 1 [0-1], next_p_813f74 [0-1] |

The Commander run took 239.894 seconds. Counts are not combined with earlier builds or called endurance. A four-seat result above means the native game actually finished, not merely that the table opened or the human left. After native human elimination, controls stayed empty while surviving AIs completed the game.

The [machine evidence](Validation/Commander-M29-2026-12-05.json) records exact callbacks/categories, native commander payment/replacement prompts, public play-count/damage annotations, defending-player IDs, failed attempts and separate candidate evidence. Earlier 0.5.0 candidate runs demonstrated command-zone replacement, a second cast, and native combat-damage annotations; they remain separately identified by artifact SHA rather than being added to the final run counts.

The final artifact's native Commander play-count annotations were: "Commander 2 times played from the command zone."; "Commander 3 times played from the command zone.". Native payment and replacement prompts are preserved with each game in the evidence; no tax or damage was calculated by the client.

## Decks, roles and native rejection

The actual editor created a 100-card deck with an explicit commander, saved it, exported qualified identities and imported them with identical roles. The native variant outcomes were:

| Case | Evidence tier | Native command objects |
| --- | --- | --- |
| Partner | Native validation and initialization | Rograkh, Son of Rohgahh; Kediss, Emberclaw Familiar |
| Background | Native validation and initialization | Master Chef; Wilson, Refined Grizzly |
| Companion | Native validation and initialization | Judith, the Scourge Diva |
| Rejected color identity | Rejected with explanation | No game |
| Rejected unassigned sideboard | Rejected with explanation | No game |

These initialization checks do not certify complete games for every Partner, Background, Companion, Doctor or exception card. The complete-game list was [Goblins](Examples/Commander/Goblins.txt). Ordinary sideboards are never inferred to be commanders. Explicit table leave was acknowledged by the native owner-only removal API and reported as terminated without an invented winner; sequential new tables were then validated.

## Regressions and lifecycle

| Constructed format | Complete match | Games | Explicit decisions |
| --- | --- | --- | --- |
| Standard | Yes | 3 | 418 |
| Pioneer | Yes | 3 | 293 |
| Modern | Yes | 2 | 177 |
| Legacy | Yes | 3 | 437 |
| Vintage | Yes | 3 | 350 |
| Pauper | Yes | 2 | 398 |

Executed tests: **89 .NET, 63 frontend and 11 focused native programs passed**. Angular production output is recorded in the machine evidence; both Windows self-contained publishes and Electron packaging passed. Native depth/reference/array/byte serialization budgets were unchanged.

The eight desktop lifecycle/security checks passed with no gameplay replay. Four-seat bridge-only restoration checks passed: same engine/table/game/player, fresh session, selected Commander game type/player count, no command replay, and a fresh offered decision through the UI. The recovery test also captured four panels/command zones at an ordinary 1440x900 window with no horizontal page overflow and exercised a collapse control. Original-profile upgrade preserved 3 decks and 58 inventory rows, and the mock replay worked through the actual portable UI.

The battlefield still requires vertical scrolling; compact/collapsible player panels and scrollable permanent lanes provide access at ordinary desktop sizes. Commander information is native text in inspection/annotations rather than a dedicated numeric damage grid. Accessibility/human usability and extreme-board density are not certified.

The measured recovery viewport was 1424x835 inside the 1440x900 window; page height was 2173 pixels. Commander chips measured 53 pixels high. Inspection submitted no gameplay, and Collapse opponents hid all three opponent command zones. Reducing the setup header and keeping hand/decision controls visible while scrolling remain UX priorities.

A separate ordinary launch passed 3 checks with no QA/debugging arguments or developer tools on child PATH: exact EXE readiness, exclusively loopback services, and normal window-close cleanup. This uses the preserved default profile and does not claim a clean Windows VM test.

## X mana and known gaps

The exact-jar audit scanned 86 pinned jars / 62,040 classes and found zero direct callers of firePlayXManaEvent. Real X-spell regressions exercise GAME_GET_AMOUNT and ordinary mana payment. The separate GAME_PLAY_XMANA path remains unobserved; no injected callback was used to claim a real-engine pass.

Commander is partial: only local two/four-seat standard-validator workflows are offered, with one human and native mirror-deck computers. Three/five-to-ten seats, remote humans, alternate Commander ban lists, all commander variants/cards, reverse-order state, a structured damage matrix and format-aware free-mulligan settings remain unavailable or unverified. The native free-mulligan default is retained. Limited is a [follow-up plan](LimitedImplementationPlan.md), not implemented support.

## Reproduce

Set .local/commander-package.json to the absolute extracted EXE, ZIP and SHA; use the existing isolated QA Playwright installation. Run the external commander-player.mjs, commander-variants.mjs, six-format multiformat-player.mjs, desktop-lifecycle.mjs --multi-format, desktop-recovery.mjs --commander, desktop-upgrade.mjs and desktop-normal-launch.mjs as recorded in the machine evidence. Run Summarize-Commander.mjs only after their independent results pass. QA scripts/runtime downloads and native research sources are excluded from the portable frontend and tracked application data.

No multi-hour soak, official MTGO connection, public release, code-signing/SmartScreen acceptance or every-card certification is claimed.
