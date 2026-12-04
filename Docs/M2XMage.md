# M2: real engine vertical slice

M2.1 follow-up is implemented: [current hardening report and validation](M21XMage.md), [protocol v1](XMageDecisionProtocol.md) and [bridge security model](XMageBridgeSecurity.md). The M2 results below are historical; M2.1 supersedes their unauthenticated transport, decision correlation and narrow coverage limitations. Engine-session restoration and complete Magic interaction coverage are still not claimed.

Validated December 3, 2026. The acceptance criterion is met: a local XMage server processes actual legal actions and Angular displays its authoritative results through the existing .NET API. Mock replay remains a separate provider. No production renderer migration, local rules implementation, or upstream source import was needed.

## Verified scenario

The bridge creates a Two Player Duel using XMage's `Constructed - Freeform` validator. Each test deck contains 20 Mountain, 20 Raging Goblin and 20 Lightning Bolt, with M10 printing references resolved from the runtime's set registry. These quantities are for the explicitly selected Freeform format, not ordinary Constructed deck legality. XMage shuffles and deals the normal seven-card hand.

The viewer keeps that hand, plays Mountain, casts Raging Goblin, responds to `GAME_PLAY_MANA` by selecting the engine-offered Mountain, and passes priority. XMage resolves the creature onto the battlefield. After advancing through the other seat's turn, the viewer casts Lightning Bolt, selects their Goblin from the engine's target set, pays with the untapped Mountain, and passes priority. XMage resolves the instant, reports three damage, puts Bolt in the graveyard and kills the Goblin. Angular shows the creature disappear, the stack empty, graveyard counts change and the actual game log update. Targeting one's own creature is intentional: this tests targeted removal without adding an opponent casting policy.

The opponent is a separate ordinary Human session with a deliberately small test policy: choose its own starting seat if asked, keep seven, pass priority/skip attackers, and discard an engine-offered card during cleanup. It never calculates rules or exposes its hand. Viewer priority remains manual; only the explicitly invoked smoke driver automates browser clicks.

The final Chrome run submitted 17 decisions through Angular buttons, .NET REST, the Java bridge and XMage. Full state returned through SSE. Assertions covered the engine-dealt seven-card hand, both real stack objects, a resolved creature, Bolt's authoritative target UUID, final graveyards, engine log, hand filtering, duplicate/changed command IDs and zero browser page errors. [Executed acceptance record](Validation/XMage-M2-2026-12-03.json) contains selected actual checkpoints. Full traces and screenshots remain under ignored `.local/xmage-evidence/`.

## Contracts and boundaries

The inspected source revision is `3094d3759325641498c084f912e33b2149e65143`. The executed binary is separately pinned to XMage 1.4.63-V2, build 2026-11-17 17:59, archive SHA-256 `B6F5D182AAFD40E531E05647A15245456FF9E7E3D5EF684CD946AF397150F191`. The distribution's exact Git commit was not established; the source revision must not be represented as its build provenance. Runtime contracts were independently checked using `javap` and compilation against those exact jars. See [feasibility](XMageFeasibility.md) for upstream module/source links and licensing findings.

`SessionImpl` connects headlessly through XMage's Java remoting protocol. `SessionHandler` and the Swing desktop are not launched. The bridge implements `MageClient`, decompresses callbacks and consumes only the viewer's `GameView`. The engine's `GameSessionPlayer.prepareGameView` supplies playable objects; `HumanPlayer.playManaHandling` receives UUID/Boolean payment replies. `AbilityPickerView.getChoices()` supplies ability UUIDs. The bridge translates these to explicit response IDs, never arbitrary Java objects. Ability selection compiles against the verified contract but was not requested by the simple final scenario; multi-ability behavior is not certified.

Current decision mapping:

| Callback | Allowed reply |
| --- | --- |
| `GAME_ASK` | Boolean answer to the engine question |
| `GAME_SELECT` | Engine-provided playable UUID or Boolean pass/finish |
| `GAME_TARGET` | UUID from that callback's target set |
| `GAME_PLAY_MANA` | Engine-provided playable-object UUID or Boolean cancel |
| `GAME_CHOOSE_ABILITY` | UUID from `AbilityPickerView.getChoices()` |

Playable-object hints are upstream clickable candidates. They are not a promise that every candidate completes a payment; XMage still checks response legality and costs. MTGO Next does not synthesize abilities, mana, targets or card movements. Integer/multiple-amount choices, X costs, arbitrary modes, piles, ordering and complete combat decisions remain unsupported and clear the action list. Reaching an unsupported prompt requires restarting this bounded experiment.

Each command must match the current game, snapshot sequence and pending allowlist. Old callback IDs are ignored. Submission disables responses; an accepted receipt means queued, not resolved. Only later server views change game state. Duplicate IDs retain their original receipts; changed duplicate payloads, fabricated responses and stale snapshots are rejected. .NET also verifies hidden-card boundaries and retains newer cached state when an old receipt arrives.

The public game log now comes from the viewer's game chat only (`getGameChatId`/`joinChat`, `ChatMessage.MessageType.GAME`). Opponent private views and unrelated chat are excluded. Publicly discarded cards can appear in the log and graveyard as expected. Plain Angular interpolation renders stripped log text; no server HTML is injected.

## Run and validate

Use [the startup runbook](XMageIntegrationPlan.md) to prepare the pinned runtime and start the server, bridge, .NET host and Angular. Keep all listeners on loopback. In Match choose **XMage local spike**. Start each gameplay check against a fresh bridge game:

```powershell
node spikes/xmage/gameplay-smoke.mjs
```

To perform all viewer commands through real browser controls using installed Chrome:

```powershell
npm.cmd install --prefix .local/xmage-browser --save-exact playwright@1.65.2
$env:XMAGE_BROWSER = '1'
node spikes/xmage/gameplay-smoke.mjs
Remove-Item Env:XMAGE_BROWSER
```

The deck is shuffled normally. The driver explicitly fails if the opening seven lacks one of the three scenario cards; it does not inject cards or secretly reorder the library. Stop and restart the bridge to get a new engine-shuffled game. This is a repeatable integration procedure, not a deterministic shuffled fixture. A clean server may be needed after force-killed older bridges exhaust game threads.

After gameplay, run the lifecycle check. It intentionally stops the current local bridge:

```powershell
node spikes/xmage/lifecycle-smoke.mjs
node spikes/xmage/summarize-evidence.mjs
```

The lifecycle check rejects stale/fabricated commands and foreign-Origin mutations, cancels an SSE subscription, requests orderly shutdown, waits for process exit, verifies .NET returns 503 and verifies mock state/collection/deck remain unchanged. For ordinary shutdown use `powershell.exe -NoProfile -ExecutionPolicy Bypass -File spikes/xmage/StopBridge.ps1`. The shutdown hook quits both matches, leaves the viewer game chat, disconnects sessions and closes HTTP/response executors. Startup failures use the same hook. Ctrl+C also requests JVM shutdown; forced OS termination can skip it. There is no automated session resume.

## Executed validation

| Check | Result |
| --- | --- |
| Java bridge compile, JDK 21.0.11 | Passed against pinned runtime jars |
| Java projection checks | Passed: face-down redaction, field whitelist, integer JSON |
| .NET Release build | Passed, zero warnings/errors |
| .NET tests | 23 passed |
| Angular tests | 20 passed |
| Angular production build | Passed, approximately 192.79 kB initial bundle |
| HTTP gameplay | Passed, actual land/creature/mana/targeted instant/resolution |
| Browser gameplay | Passed, Chrome 158.0.8127.89, 1600 x 1050, no page errors |
| Lifecycle/negative commands | Passed |
| Existing mock HTTP smoke | Passed all twelve transitions, collection/deck/SSE and origin checks; isolated deck path used |

An early scenario stopped at the test opponent's required cleanup discard; adding only the verified target response fixed it. Initial sandbox compilation could not read external runtime jars and was repeated with scoped execution access. A running prior .NET host locked build outputs; stopping that owned host allowed the final clean build. These failures were resolved before acceptance was recorded. Upstream XMage's full build/test suite was not run; the official runtime distribution was used.

## Limits and recommendation

This is one local game, two seats, one exported player perspective, fixed test decks and a narrow decision set. It does not integrate the saved deck library or collection into XMage. Controller/owner changes, attachments, counters, reveals, extra zones and complete stack controller/cost metadata still need projection work. There is no public matchmaking, authenticated transport, process supervisor, reconnection recovery, packaging or long-duration certification. Local endpoints reject normal cross-origin JSON mutations but remain an unauthenticated development surface; do not publish them. Dependency redistribution/security review and artwork licensing remain separate work.

Continue the optional Java bridge architecture. Next implement versioned decision DTOs and per-launch transport credentials, then exercise multi-ability/payment/cancel and target edge cases against this real engine before expanding gameplay. Keep Angular DOM and the existing .NET provider boundary. M1.2 multi-deck/catalog work remains separate and unfinished.
