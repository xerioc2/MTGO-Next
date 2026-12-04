# M2.3 advanced gameplay

Validated December 3, 2026 (America/Chicago). Angular DOM, .NET 10 and the isolated headless Java bridge remain in place. XMage alone computes costs, target legality, combat, triggers and resulting zones. The mock provider is unchanged.

## Verified full turn

`advanced-smoke.mjs stack` drives Angular in Chrome when `XMAGE_BROWSER=1`. A separate Human-session test opponent casts Counterspell against the viewer's first Raging Goblin, choosing the engine-offered stack target and paying with Mox Sapphire. The viewer casts a second Goblin, attacks, and the opponent assigns Memnite and Ornithopter as blockers. Giant Growth resolves before combat damage. XMage requests a constrained multi-amount answer; Angular submits it through .NET and the bridge, and the engine kills both blockers while keeping the attacker alive.

In postcombat main, the viewer casts Shock targeting that Goblin and responds with Lightning Bolt. XMage resolves Bolt, kills the already damaged creature, and handles Shock's invalid target. The viewer makes cleanup discard choices and passes into the opponent's next turn. Tests assert authoritative graveyards, stack clearance, target UUIDs, two blockers and turn advancement. No receipt or animation moves cards locally. The simpler `advanced` fixture also passed a complete browser turn with one Raging Goblin blocker.

## Mana and decisions

The `mana` fixture uses Black Lotus, Shivan Reef, Mox Ruby/Emerald/Pearl, Grizzly Bears, Boros Recruit and Fireball. Verified native decisions include choosing white mana, choosing Reef's blue ability, selecting sources and existing pool colors, generic/colored costs, hybrid payment, announcing X, optional target completion, canceling an incomplete X=9 cast, and resolving X=3 against a player. An out-of-range integer response is rejected without consuming the decision. The engine decides whether a selected pool color satisfies the unpaid cost; the UI does not filter colors using local payment rules.

The additional `effects` fixture covers Doomed Traveler and Rest in Peace. See the [coverage matrix](M23DecisionCoverage.md) and [executed evidence](Validation/XMage-M23-2026-12-03.json) for the final run status. Full snapshots and screenshots are ignored local evidence under `.local/xmage-evidence/`; the checked-in report is a small extraction of actual runs.

## Reproduce

Prepare the same pinned runtime using the existing M2 instructions. Use separate terminals for the API, Angular and the supervised engine. Stop an existing owned engine before choosing another fixture. These commands never connect to public XMage or official MTGO.

```powershell
dotnet build MtgoNext.sln -c Release
# Run from src/MtgoNext.Host, with an isolated deck file for smoke tests:
dotnet bin/Release/net10.0/MtgoNext.Host.dll --DeckPath C:/Users/xerio/mtgo2.0/.local/smoke/m23-deck.json
# Run from src/frontend:
npm.cmd start
# Run from repository root, one fixture at a time:
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/Run-LocalEngine.ps1 -Scenario stack
$env:XMAGE_BROWSER='1'
node spikes/xmage/advanced-smoke.mjs stack
# Stop the owned engine (Ctrl+C in its supervisor), then launch -Scenario mana:
node spikes/xmage/mana-smoke.mjs
# Stop and launch -Scenario effects:
node spikes/xmage/effects-smoke.mjs
# Stop and launch -Scenario triggers:
node spikes/xmage/decision-smoke.mjs triggers
```

Fixtures use ordinary native Freeform Unlimited matches, custom opening-hand settings and four copies of each named card. Seven-type decks have 28 cards and a 26-card opening hand; the mana deck has 32 and 30. Drawing leaves enough copies for the tested path regardless of shuffle. This is a bounded regression setup, not normal Constructed deck legality, a seeded shuffle, an engine test-mode cheat or state injection. UUIDs, shuffle order and coin-toss winner vary. Both policies choose the harness starting seat for the full-turn scenario. Cleanup is an actual engine decision. Policies select only their own offered UUIDs and answers, and never export the opponent's hand. Unhandled prompts pause the test.

## Protocol and UI

Protocol v1 gains additive optional numeric constraints, selected target IDs, creature characteristics, public exile and combat groups. See [protocol details](XMageDecisionProtocol.md). The existing command envelope, ownership checks, stale revisions, duplicate receipts, single in-flight submission, uncertain-outcome handling and authentication remain intact. Java validates numbers using the installed XMage `MultiAmountType` implementation. String-choice values and native enum objects stay private to the bridge behind offered action IDs.

The existing decision panel now shows category/status, active player, priority, bounded number inputs and totals. Cards highlight offered/selected targets and provide accessible selection buttons. Creature power/toughness and marked damage, combat participants, stack target labels, and public graveyard/exile entries come from authorized views. Input survives informational snapshots only while the decision ID stays the same. A new decision clears it. No renderer migration or automatic priority/yield feature was added.

## Validation and limits

Run `dotnet test MtgoNext.sln -c Release --no-restore`, `npm.cmd test` and `npm.cmd run build` from the appropriate directories. `scripts/Test-XMageBridge.ps1 -WithServer` compiles the bridge separately and runs projection, protocol, amount, serialization-resource and actual remoting checks. The native check confirms test mode disabled, blank admin rejected and single-attempt remoting. Existing API/browser authentication, mock replay and hidden-information regressions are retained.

Executed results: **50 backend tests, 30 frontend tests**, Release build with zero warnings/errors, Angular production build **201.86 kB initial**. All five Java check programs passed. Browser full-turn/stack/mana runs had zero page errors; amount-decision SSE interruption/recovery produced zero replay POSTs. Real trigger ordering, optional accept/decline, death and replacement fixtures passed. Mock replay/deck persistence, authenticated API/browser security and live bridge negative checks passed. The listener audit also recognizes the supported `dotnet MtgoNext.Host.dll` launch form.

The runtime is still XMage 1.4.63-V2, build 2026-11-17 17:59; the inspected source pin is `3094d3759325641498c084f912e33b2149e65143`. The binary's Git commit is unknown; it must not be represented as that later source revision. Runtime archive SHA-256: `B6F5D182AAFD40E531E05647A15245456FF9E7E3D5EF684CD946AF397150F191`. No upstream source or binary was imported into application source. Existing licensing notices apply.

This is a validated vertical slice, not complete Magic coverage. First/double strike, trample and deathtouch require dedicated real-game fixtures before certification. Generic numeric handlers do not establish those mechanics' coverage. Pile choices, legacy `GAME_PLAY_XMANA`, sideboarding and arbitrary multiplayer decisions remain blocked. Exile cards have empty owner/controller IDs because `ExileView` does not supply a stable owner UUID; battlefield control-changing effects remain outside tested coverage. Revealed/looked-at choices, attachments, counters and arbitrary restricted mana need further projection work. Native process/session restoration is not implemented. Unknown commands are never automatically replayed.

M2.4 should prioritize keyword-combat and competing-replacement fixtures, stronger object ownership/zone projections and explicit unsupported-decision diagnostics. Keep the existing renderer and local supervision; public multiplayer still requires addressing the native remoting risks documented in M2.2.
