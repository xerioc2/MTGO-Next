# M2.1: reliable engine decisions and integration hardening

Validated December 3, 2026. The M2 vertical slice now uses a versioned, ownership-bound decision contract and an authenticated local Java bridge. Angular DOM, .NET 10, all existing providers and mock collection/deck workflows remain in place. No separate rules engine, frontend rewrite, upstream source import or official MTGO connection was introduced.

## Implemented

- Protocol v1 adds public bridge session ID, actual player ID, snapshot revision, opaque decision UUID, category, lifecycle status, offered responses/selectable UUIDs, single-response cardinality and native optional-target metadata. Mock contracts remain compatible through optional fields.
- Java independently rejects wrong player/session/game/decision/version, stale revisions, consumed decisions and fabricated choices. .NET also validates ownership/projections. Original duplicate command receipts remain idempotent; a new command ID cannot reuse a consumed decision.
- Submission distinguishes queued, sent, callback observed, failed and unknown. Later views are authoritative; a receipt never moves a card. A pending-confirmation timeout does not retry an action. Native XMage does not provide an application-command acceptance/result ID, so acceptance remains explicitly unconfirmed.
- A 256-bit per-launch token protects every Java endpoint. The Windows launcher restricts the bootstrap directory ACL before writing, keeps secrets out of arguments/logs/browser responses, prevents competing launches and deletes credentials on orderly exit. Exact routes, Host/Origin rules, JSON/schema/size checks, HTTP limits and per-game/player ownership narrow the boundary.
- Callback ordering now separates view/query watermarks from bounded event deduplication. This fixes an observed loss of a late public damage log. Independent HTTP/SSE receipt races cannot regress cached state; retired sessions cannot replace new sessions.
- Real server loss marks peers disconnected independently of their remoting socket flags, invalidates decisions and rejects commands. SSE/view reconnection is supported and tested; restoration of an engine session after process/server loss is not claimed.

The M2 ability-picker handler had been misplaced in the opponent branch. It now affects only the authorized viewer, and harness private prompts/errors are not projected. Unexpected game/player views are rejected. Face-down and opponent-hand/library filtering remain in place.

## Real-engine scenarios

| Scenario | Observed behavior |
| --- | --- |
| M2 baseline, now protocol/authenticated | Seven-card hand, multiple offered actions, Mountain, Raging Goblin, red payment, priority, multiple legal Bolt target candidates, target UUID on stack, damage/death/graveyards and browser DOM/SSE |
| Stack response opportunity | The separate Human seat receives priority with a real spell on the stack, then explicitly passes; no local stack simulation |
| Trigger profile | Plains payment, Soul Warden and Soul's Attendant; engine asks to order distinct triggers; optional Attendant trigger declined and later accepted; engine life updates |
| Combat profile | Explicit zero attackers, explicit zero blockers, later selecting an engine-offered blocker; engine combat kills both Goblins without additional player damage on the blocked attack |
| Browser recovery | Interrupted SSE disables actions; reconnect and Full snapshot recover the same game/decision without a POST or command replay |
| Actual engine disconnect | Stopped the owned XMage server; bridge publishes disconnected, removes actions and rejects commands while mock remains available |

`GAME_CHOOSE_ABILITY` is compiled against `AbilityPickerView.getChoices()` and projected, but these scenarios did not independently exercise a multi-mana-ability picker. Trigger ordering is a different verified native contract: `GAME_TARGET` with a `CardsView` of abilities and a **null** ordinary target set. It was implemented only after inspecting that actual upstream overload. Red/white payments were tested; arbitrary floating-pool color selection, hybrid/X costs and modes/amount arrays remain outside the verified slice.

Full multi-blocker ordering, complex damage assignments, full combat graphs, controller/owner changes, attachments/counters, extra zones, saved-deck loading into XMage and long-duration operation remain incomplete. The app presents inactive unsupported decisions instead of inventing replacements.

## Repeatable local validation

Follow [the existing startup runbook](XMageIntegrationPlan.md) for the pinned runtime, local server, .NET host and Angular. Use Windows PowerShell/JDK 21. Start the bridge with one profile at a time:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File spikes/xmage/RunBridge.ps1 -Scenario smoke
```

The default profile keeps M2's 60-card Freeform deck. `smoke`, `triggers` and `combat` use **engine-validated Freeform Unlimited** nine-card decks, three copies of each relevant card, and the normal shuffled seven-card hand. Seven cards out of three groups of three guarantees each group appears; additional normal draws provide remaining material. This removes the baseline driver's random missing-card startup failure without replacing the shuffle, inserting cards or using a local rules transition. It is deliberately a test format, not ordinary Constructed deck validation. A fixed random seed or fixed card order is not claimed.

For the baseline profile:

```powershell
node spikes/xmage/hardening-smoke.mjs
$env:XMAGE_BROWSER = '1'
node spikes/xmage/gameplay-smoke.mjs
Remove-Item Env:XMAGE_BROWSER
node spikes/xmage/recovery-browser.mjs
```

Browser helpers use the installed Chrome and the existing ignored local Playwright helper. Install it if necessary with `npm.cmd install --prefix .local/xmage-browser --save-exact playwright@1.65.2`. No browser receives the bridge token.

Stop the bridge through the authenticated helper before changing profile:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File spikes/xmage/StopBridge.ps1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File spikes/xmage/RunBridge.ps1 -Scenario triggers
# In another terminal:
node spikes/xmage/decision-smoke.mjs triggers
```

Repeat with `-Scenario combat` and `node spikes/xmage/decision-smoke.mjs combat`. The combat harness plays only engine-offered Mountain/Goblin/payment/attacker choices; it does not compute rules. Both drivers test that a consumed decision cannot be submitted again under a new command UUID. Keep each driver tied to a fresh matching game; test decks eventually run out of cards.

`node spikes/xmage/lifecycle-smoke.mjs` intentionally stops the current bridge and verifies token removal, 503 and preserved mock state. To reproduce the actual server-loss check, stop only the owned test server terminal while the bridge is still running, then run `node spikes/xmage/disconnect-smoke.mjs`. Restart server and bridge afterward; this starts a new game, not a restored session. Do not kill unrelated Java processes.

Java protocol/projection unit checks, after bridge compilation:

```powershell
$runtime = Join-Path ([IO.Path]::GetTempPath()) 'mtgonext-xmage-1.4.63v2/server'
$cp = (Join-Path (Get-Location) '.local/xmage-classes') + ';' + $runtime + '/lib/*'
javac -encoding UTF-8 -classpath $cp -d .local/xmage-classes spikes/xmage/bridge/ProjectionChecks.java spikes/xmage/bridge/ProtocolChecks.java
java '-Djava.awt.headless=true' -cp $cp ProjectionChecks
java '-Djava.awt.headless=true' -cp $cp ProtocolChecks
```

Application checks remain `dotnet test MtgoNext.sln -c Release`, `dotnet build MtgoNext.sln -c Release`, and frontend `npm.cmd test` / `npm.cmd run build`. Use an isolated `--DeckPath` when running the existing mock HTTP smoke because it saves a test draft.

## Validation and evidence

The final application suites pass **31 backend tests and 26 frontend tests**. Release build passes with zero warnings/errors; Angular production build passes at approximately 193.99 kB initial bundle. Java projection and protocol checks pass, including timeout/reordered-callback unit cases. These synthetic transport checks are not presented as real-engine gameplay tests.

Real HTTP/browser gameplay, trigger ordering/optional questions/white payment, zero/selective combat, ownership/security negatives, SSE recovery, actual server loss, authenticated shutdown and original mock smoke were executed separately. [M2.1 evidence](Validation/XMage-M21-2026-12-03.json) summarizes their actual checkpoints; full traces/screenshots remain ignored under `.local/xmage-evidence/`. Different test game IDs are intentional; the report does not imply all scenarios occurred in one game.

Encountered and corrected: Windows `Set-Acl` requested an unnecessary audit privilege on repeated launch (replaced with an access-only DACL update); Node fetch ignored a spoofed Host test header (raw HTTP now tests the actual header); global callback ordering dropped a late damage log (independent watermarks); native trigger ordering had no ordinary target set (verified `CardsView` path); frontend tests caught same-game revision reset at session changes and queued-decision setup. A compile-time local variable collision was corrected. Final results refer to reruns, not the failed attempts. Upstream XMage's complete build/test suite and a dependency security audit were not run.

## Security and remaining work

Read [protocol semantics](XMageDecisionProtocol.md) and [the security model](XMageBridgeSecurity.md). This milestone authenticates Java HTTP; it does **not** isolate malicious software running as the same user, authenticate the whole .NET development API, or secure upstream anonymous Java remoting. These remain local development services. No production/shared-machine security claim is made.

Continue the separate Java bridge. Next isolate/authenticate upstream remoting and the desktop-to-.NET boundary for the intended deployment, then exercise multi-ability mana/pool choices, cancellation/invalid-target reprompts and complex combat with exact engine cases. Implement native session restoration only after a dedicated end-to-end investigation. Preserve Angular DOM, mock mode and the .NET provider boundary. M1.2's separate catalog/library work remains unfinished.
