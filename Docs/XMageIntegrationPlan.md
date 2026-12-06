# XMage integration plan and spike runbook

For the M3.3 portable lane, [current validation](M33GameplayValidation.md) and [decision contracts](M33DecisionCoverage.md) supersede the historical spike examples below. `Build-Portable.ps1` and the development `RunServer.ps1` apply both pinned narrow source corrections: zero-timeout Limited construction and uncompressed native choice callbacks. No original engine jars or resource limits are changed. `RunBridge.ps1` compiles the generalized choice/consent/manual-preference and existing Limited/Draft lanes. Debug instrumentation remains separate from normal Player Mode.

M2.2 startup requires browser pairing via `scripts/Open-Client.ps1`; all API routes now authenticate requests. For the optional owned server/bridge supervisor, use `powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/Run-LocalEngine.ps1`. See [current lifecycle/run instructions](XMageSessionLifecycle.md) and [security findings](M22TransportSecurity.md). Existing Node smoke scripts use the protected local automation helper and never forward its token to Angular.

For current M2.1 validation, authenticated lifecycle and the `smoke`/`triggers`/`combat` profiles, use [M21XMage.md](M21XMage.md). The launcher now creates a protected ephemeral credential consumed by .NET. Direct anonymous HTTP calls to port 5280 are rejected. Use the .NET routes and authenticated StopBridge helper; no token is supplied to Angular.

M2 now verifies creature casting, mana payment, targeted Lightning Bolt and full resolution through Angular controls. See [M2 acceptance, current limits and tests](M2XMage.md). The original land-only `smoke.mjs` remains a smaller alternative; run either driver against a fresh bridge game, not sequentially against an already advanced game.

## Current decision

Continue with an optional headless Java bridge. The first local engine connection is proven. Stop at this spike's boundary: do not begin a full gameplay refactor or treat the pending M1.2 catalog/library implementation as completed.

## Repeat the experiment on Windows

Requirements: installed JDK 21 with `java` and `javac`, .NET 10, existing frontend dependencies. The scripts use a process-local PowerShell execution-policy option when needed; no persistent policy changes are made.

From the repository root, prepare the pinned official runtime:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File spikes/xmage/Prepare.ps1
```

This downloads about 255 MB if missing, verifies the recorded SHA-256, extracts only the server subtree into `%TEMP%/mtgonext-xmage-1.4.63v2/server` and applies loopback configuration. The extracted server creates its own H2 databases and logs there. It never modifies an MTGO installation or a normal XMage installation. The hash does not substitute for a publisher signature.

Start these in separate terminals:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File spikes/xmage/RunServer.ps1
```

Wait for `Started MAGE server - listening on 127.0.0.1:17181`. First startup builds the local card database and takes longer.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File spikes/xmage/RunBridge.ps1
```

Wait for `HTTP_READY`. This compiles the small bridge into ignored `.local/xmage-classes`, connects two unique anonymous local test sessions and starts the test game.

```powershell
dotnet run --project src/MtgoNext.Host -c Release
```

```powershell
cd src/frontend
npm.cmd start
```

Open http://localhost:4200 → Match → Gameplay source → XMage local spike. Keep the opening hand with No / keep hand. If asked, select the viewer seat (`next_p_…`) as starting player. Use only offered engine buttons. An engine-listed Mountain response plays a legal land; the view changes only after callbacks. If an unsupported prompt occurs, restart the experiment instead of inventing a response.

The current Freeform test deck contains 20 each of Mountain, Raging Goblin and Lightning Bolt. M2 certifies the bounded mana/creature/targeted-instant path described in the acceptance report. General Magic decisions remain incomplete.

Stop the bridge with `powershell.exe -NoProfile -ExecutionPolicy Bypass -File spikes/xmage/StopBridge.ps1`; it quits its game and closes sessions before exiting. Stop the server with Ctrl+C. Restart the server if games were abandoned by forced termination; otherwise its limited game thread pool may remain occupied. Mock mode continues to work when both Java processes are absent.

## Repeatable checks

Against a fresh test game, from repository root:

```powershell
node spikes/xmage/smoke.mjs
```

This drives the .NET endpoint through actual setup decisions, checks the visible hand, plays a server-offered land, observes the authoritative battlefield and a new opponent-priority callback, and rejects stale/fabricated responses. It also checks duplicate-ID receipts and changed-payload rejection. It saves local evidence under `.local/xmage-evidence` and intentionally advances the game.

Java boundary checks, after bridge compilation:

```powershell
$runtime = Join-Path ([IO.Path]::GetTempPath()) 'mtgonext-xmage-1.4.63v2/server'
$cp = (Join-Path (Get-Location) '.local/xmage-classes') + ';' + $runtime + '/lib/*'
javac -encoding UTF-8 -classpath $cp -d .local/xmage-classes spikes/xmage/bridge/ProjectionChecks.java
java '-Djava.awt.headless=true' -cp $cp ProjectionChecks
```

Optional browser check uses installed Chrome, not a downloaded browser:

```powershell
npm.cmd install --prefix .local/xmage-browser --save-exact playwright@1.65.2
node spikes/xmage/browser-check.mjs
```

Run the HTTP smoke test first so a Mountain is on the battlefield. The Chrome check switches the Angular source, verifies hand/battlefield, clicks Pass priority, waits for a later server callback through SSE and records a screenshot. It is an intentionally small integration check, not a large browser suite.

## Executed results

| Check | Observed result |
| --- | --- |
| Java server startup and loopback sockets | Passed with official 1.4.63-V2 runtime and Java 21.0.11 |
| `javac` bridge against runtime jars | Passed |
| Java projection checks | Passed: hidden identity, explicit field whitelist, integer JSON representation |
| Local .NET HTTP engine smoke | Passed: game, hand, land, battlefield, priority, duplicate/stale/changed commands |
| Chrome rendering and priority/SSE | Passed, Chrome 158.0.8127.89, 1600×1050, zero page errors |
| .NET unit tests | 19 passed, including five new bridge projection checks |
| Frontend unit tests | 20 passed, including source-switch/fallback/routing checks |
| .NET solution and Angular production builds | Passed; final rerun recorded in Progress.md |

Failures found and corrected: uninitialized proxy enum, missing Java `java.io` module access, unqualified/incorrect printing references, wrong deck-validator name, restored old test sessions, Gson integer-to-decimal conversion in receipts, an overly exact browser button locator and a relative Playwright API URL. Reusing an advanced game exposed an ambiguity in the smoke driver's name-based Mountain lookup: it could select the battlefield mana ability instead of a hand card. The driver now selects the actual hand UUID from the engine allowlist; the final clean-game run passed. The resulting mana prompt correctly remains an unsupported spike decision. A running old .NET host locked its binaries during one build; stopping that owned development host resolved it. Sandbox-only build/restore failures were retried with scoped authorized execution. No build failure is hidden as a passing check.

The official distribution was used rather than rebuilding the complete upstream engine. XMage's upstream test suite, packaging and dependency security audit were not executed. The table above records the original spike; M2 subsequently passed 23 .NET tests, 20 frontend tests and real creature/instant browser gameplay, as detailed in the M2 report.

## Next bounded work, subject to a later task

The list below records the original spike plan. M2.1 has since implemented versioned decisions, per-launch Java HTTP authentication, selected real trigger/combat cases, timeout semantics and tested view recovery. Native session restoration, broader cost/combat support, deployment isolation/authentication and the full dependency audit remain open.

1. Add versioned JSON envelopes with explicit decision IDs/message IDs, typed answer schemas and request/connection authentication. Preserve rejected commands and authoritative receipt/result distinction.
2. Cover ability selection, costs/mana, target sets, modes, numbers, combat and trigger ordering individually using real engine tests. Include both negative and successful paths.
3. Complete projection semantics for owner/controller, counters, attachments, multiple zones, reveals and multiple players. Test every hidden-info perspective at the Java boundary and .NET boundary.
4. Implement supervised lifecycle, timeout/stale-state behavior, safe disconnect/resume and bounded logs/queues under prolonged sessions.
5. Review exact dependency licenses/security and runtime redistribution before any packaged release. Keep gameplay independent from official MTGO accounts and data.

Resume M1.2 catalog/multi-deck work separately after deciding how catalog identities map to XMage's printing/set references. Neither that work nor complete engine integration is claimed finished here.
