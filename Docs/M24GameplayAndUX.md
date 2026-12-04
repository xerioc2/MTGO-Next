# M2.4 advanced rules and battlefield UX

M2.4 keeps Angular 21 DOM rendering, .NET 10, the optional Java bridge and XMage's authoritative rules. The acceptance path uses actual Angular controls, authenticated .NET commands and player-specific engine callbacks. No mock outcomes or local damage/target/replacement algorithms are used.

## Checkpoint and provenance

Before implementation, 132 tracked/unignored M2.3 source files were archived at `.local/checkpoints/M23-20261204-015647.zip` with a per-file SHA-256 manifest beside it. Archive SHA-256: `615AEE60B8CD8C2AB46E6A72296E50DFBDE390ECF694FDCF048DEC528448F6C3`. Ignored runtime binaries, credentials, dependencies and build artifacts were excluded. Nothing was committed or pushed.

The runtime remains XMage **1.4.63-V2, build 2026-11-17 17:59**. Inspected upstream source: `3094d3759325641498c084f912e33b2149e65143`. This is a source-inspection pin, not the unverified Git revision of the binary archive. Archive hash/licensing notices remain as recorded in M2/M2.3. No upstream source import, official MTGO connection or public-server exposure was added.

## Real-engine coverage

| Fixture | Engine result checked by exact object IDs / state |
| --- | --- |
| `first` | Fervent Champion assigns first-strike damage to Memnite before normal damage; Champion and Ornithopter survive |
| `combo` | Swiftblade Vindicator with Rancor, Basilisk Collar and Swiftfoot Boots attacks untapped, kills two blockers with deathtouch, tramples and deals damage twice; life totals become 26–16 |
| `first-double` | The same double striker is blocked by Fervent Champion and Ornithopter; simultaneous first-strike damage kills it before its second damage step; life totals become 23–19 |
| `trample` | Ball Lightning assigns damage to two blockers, deals three to the defender, and dies to the returning damage |
| `prevent` | Fog prevents combat damage, including trample; all three exact combatants survive undamaged |
| `targets` | Arc Trail's two distinct ordered targets both receive damage and die |
| `target-partial` | A responding Lightning Bolt removes Arc Trail's first target while Arc Trail remains on the stack; its remaining player target receives one damage |
| `target-all` | Two responding Bolts remove both targets before Arc Trail resolves; XMage reports the failed resolution |
| `repeat` | Common Bond targets the same creature in two independently offered target slots; two +1/+1 counters produce a 4/4 and appear in inspection |
| `revise` | Rolling Thunder announces X, selects/removes/reselects a target, selects a second, confirms and distributes damage; both exact targets die |
| `replace-exile` | Rest in Peace and Wheel of Sun and Moon both apply. The affected player chooses Rest in Peace; Shock and Doomed Traveler are exiled |
| `replace-library` | Choosing Wheel instead puts both cards in the library; its count increases by two and identities remain filtered. No death token is created |

These are narrow repeatable fixtures, not certification of every card with these mechanics. See [detailed coverage](M24RulesCoverage.md). The final [executed evidence](Validation/XMage-M24-2026-12-03.json) records actual run results, constraints, choices, public checkpoints and browser metrics. Full traces and screenshots stay under ignored `.local/xmage-evidence/`.

## Contracts

No new protocol version or arbitrary engine-call endpoint was needed. `GAME_GET_MULTI_AMOUNT` supplies per-recipient constraints and a total range; the existing bounded vector answer handles combat and spell damage. The engine assigns trample remainder and computes deathtouch/lethal damage. Tests provide explicit scenario intentions, never an application damage algorithm.

The verified `HumanPlayer.choose` loops accept a currently chosen UUID to remove it. The bridge now offers `remove:<uuid>` only from that query's `chosenTargets`. Each response is still a native `sendPlayerUUID` bound to session, player, game, revision and decision. No generic undo, required-target cancellation or arbitrary removal is invented. Native optional completion controls remain explicit.

Competing replacements arrive as `GAME_CHOOSE_CHOICE` with the actual `Choice.getMessage()` and keyed entries. The bridge retains keys privately, publishes offered opaque IDs/labels, and calls `sendPlayerString` with the selected key. It never synthesizes the upstream persistent `#` preference prefix. The affected player's own callback selects the replacement; .NET/Angular impose no ordering.

Inspection adds optional `manaCost`, `typeLine`, `rules`, `types` and existing counters/attachment fields from authorized card views. Rules are normalized to plain text and rendered with Angular text interpolation. Hidden identity/inspection metadata is redacted in Java and rejected in .NET. Opponent hand/library objects remain excluded. See [protocol details](XMageDecisionProtocol.md).

## Battlefield

[Design and measurements](M24BattlefieldDesign.md) describe the separated battlefields, type lanes, horizontal hand, hover/pinned/keyboard inspector, target and combat links, bounded decision list, visible manual priority, stack and collapsible log. Counters and aura/equipment relations come from actual engine views. CSS-only feedback honors reduced motion and never holds a command, snapshot, clock or decision for an animation.

The engine's native target prompt is displayed verbatim with current-group selections and its required/optional status. The API does not expose a universal global remaining-target count or full target-slot history. The UI does not guess these from card text. See the coverage report for that exact contract limit.

## Reproduce

Use the existing prepared runtime, normal API and Angular startup instructions. For manual browsing, run `scripts/Open-Client.ps1`; the browser drivers use the same one-use grant → HttpOnly-cookie pairing flow through `scripts/local-client.mjs`. Privileged API/bridge credentials never become Angular state.

```powershell
dotnet build MtgoNext.sln -c Release --no-restore
dotnet test MtgoNext.sln -c Release --no-build
# In src/frontend:
npm.cmd test
npm.cmd run build
# From root, with the API and Angular already running:
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/Test-M24.ps1
# A separately owned loopback server may be borrowed explicitly:
powershell.exe -NoProfile -ExecutionPolicy Bypass -Command "& ./scripts/Test-M24.ps1 -UseExistingServer -Only combo,revise,replace-library"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/Test-XMageBridge.ps1 -WithServer
```

The default test runner starts/stops an owned supervised engine for each case and refuses an occupied bridge port. `-UseExistingServer` never stops the borrowed server. An owned test-control file requests orderly stop; a Windows process job bounds cleanup on failure. A failure stops the suite and preserves its trace/screenshot. No fixture is automatically retried or continued under a guessed decision.

Fixtures use ordinary Freeform Unlimited matches, four copies of nine card names, a native custom 34-card opening hand and an ordinary shuffled deck. These quantities guarantee needed copies without seeded shuffles or injected game state; they are not normal Constructed format claims. The opponent is a separate Human session selecting only its own offered setup and blocking decisions. Native test mode remains off. Use an isolated API `--DeckPath` when running the existing mock save smoke.

## Validation boundaries and next work

Final validation: **57 backend tests, 34 frontend tests**, Release build with **zero warnings/errors**, Angular production build **222.20 kB initial**, all five Java check programs, and **12 new real-engine/browser fixtures totaling 542 submitted decisions**. Existing M2.3 full-turn, X/hybrid/cancel/mana and optional/simultaneous-trigger regressions passed again. Mock replay/collection/deck/SSE, API/browser authentication, bridge negative tests and actual native-server disconnect checks passed. Combat-amount browser recovery preserved the decision and issued zero replay POSTs. All six final owned listeners were loopback-only.

The new fixture assertions caught and corrected two meaningful test issues: the native phase is named `First Combat Damage`, and a card's hand UUID must not be confused with its stack-object UUID when deciding when to cast a response. The invalidation cases now require the target to be gone while Arc Trail remains on the stack, before checking final resolution. Browser pin checks wait for Angular's rendered state rather than assuming immediate DOM updates. All corresponding final runs passed; no test outcome was supplied by mock gameplay.

The validation artifact separates .NET tests, frontend tests, standalone Java checks, actual native games, browser UX/security checks and the isolated synthetic renderer benchmark. Standalone Java checks are **not** a run of upstream `Mage.Tests`. Browser rAF/input/heap measures do not establish physical input-to-photon latency, total memory, network latency or long-session stability.

Remaining gaps include special/pile/legacy-X-mana/sideboard decisions, multiplayer, restricted mana variants, complete control/owner and revealed-zone projections, arbitrary replacement chains and packaged accessibility/long-session testing. Native session restoration and shared-machine/public remoting security remain outside this milestone. Exile ownership remains unknown in the current view DTO. Existing M1.2 catalog/library work is preserved and remains separate.

Recommended next: deepen projection/visibility and uncommon decision coverage, add long-session/resource and accessibility audits, and test competitive stop/yield semantics only through verified engine interfaces. Keep manual priority and the current renderer; do not turn this milestone into M3 deployment.
