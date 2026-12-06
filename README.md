# MTGO Next

The current local portable alpha is **0.7.0-alpha.1 for Windows x64**. It adds native Booster Draft Swiss/Elimination and Cube Draft Swiss with manual pack selection, real native computer drafters, Limited deckbuilding, matches and event standings. Sealed, six partially supported constructed formats and local two/four-player Commander remain available. Extract the complete portable ZIP and open **MTGO Next.exe**; the distribution bundles its runtimes.

Start drafting from **Match → Draft / Cube**, choose the offered product, structure and four/eight-seat pod, then explicitly select and confirm each pick. M10 Draft and Cube Tutor 360 Pauper are offered; [Draft validation](Docs/DraftValidation.md) distinguishes completed configurations from untested combinations. **Play Sealed / Limited** retains M10/M15 six-booster Sealed. Local deck copies can be saved/exported separately. Keep the app open for an active event: a cached pool cannot restore a stopped native engine. Remote-human matchmaking remains unavailable. Player decisions stay manual, apart from mandatory native timeout outcomes; external QA is separate.

See [desktop instructions](Docs/DesktopDelivery.md), [current progress](Docs/Progress.md), [capability tiers](Docs/XMageCapabilityMatrix.md), [Draft contracts](Docs/DraftIntegration.md), [Cube contracts](Docs/CubeIntegration.md) and the [Limited plan](Docs/LimitedImplementationPlan.md). The next major priority is the dedicated graphical overhaul. The M2.7.1 callback serialization correction and historical evidence are retained; no new multi-hour endurance run or human usability certification is claimed. Nothing is pushed or published without authorization.

## Historical milestone notes

**M2.7 is partially complete.** Optional bounded decision tracing now covers Java, .NET, SSE and Angular, with real native delivery/mana/recovery regressions and read-only stall diagnostics. The fresh required attempt failed at **54.85 minutes, 16 certified games/seven matches and 1,871 UI decisions**. A separate short run captured a native priority-query gap before bridge reception. The original missing mana callback remains unresolved; **no two-hour pass or human usability approval is claimed**. See [decision evidence](Docs/M27DecisionDelivery.md), [independent run outcomes](Docs/M27EnduranceValidation.md), [memory/latency analysis](Docs/M27MemoryProfile.md), [owner playtest checklist](Docs/M27HumanPlaytest.md) and [current progress](Docs/Progress.md).

**M2.6 reliability work** adds immediate owner-bound Java-bridge restoration of an existing local XMage match, fresh session/decision generations, recovered sideboarding and authorized search/ordering card inspection. Engine-process restart remains match loss; uncertain commands are never replayed. See [recovery/startup](Docs/M26SessionRecovery.md), [soak method/results](Docs/M26SoakTesting.md), [decision coverage](Docs/M26DecisionCoverage.md), [player review](Docs/M26PlayerExperience.md) and [current validation status](Docs/Progress.md). The optional supervisor retains the original local server during bounded bridge restoration attempts. `-DisableBridgeRecovery` selects the earlier fail-stop behavior. Keep the engine local-only.

The earlier M2.6 endurance attempt completed **25 games in nine matches over 85.73 minutes**, then stalled on native mana-decision delivery. Native recovery preserved that game without replay, but the **continuous two-hour target did not pass**. The missing-delivery cause and human usability validation remain open.

The optional **M2.5 playable alpha** now supports complete local best-of-three Modern matches through XMage, saved deck selection, London mulligans, temporary sideboarding and authoritative results. Angular DOM rendering and the separate mock collection/deck/replay remain. See the [alpha launch/play instructions](Docs/M25PlayableAlpha.md), [match lifecycle](Docs/M25MatchLifecycle.md), [recovery limits](Docs/M25SessionReliability.md) and [validation](Docs/Progress.md). `scripts/Run-LocalEngine.ps1` defaults to the idle `play` lobby; select XMage in Match and explicitly start a saved deck. No official MTGO or public-server connection is made.

M2.2 authenticates the entire API, hardens local XMage launch settings and adds owned-process supervision. Read [transport findings and validation](Docs/M22TransportSecurity.md), [session lifecycle](Docs/XMageSessionLifecycle.md) and [desktop security design](Docs/DesktopSecurityDesign.md). After starting backend/frontend, run `powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/Open-Client.ps1` to pair the browser. Opening the shell URL alone does not authenticate a new browser session.

M2.1 now adds authenticated bridge HTTP, versioned player decisions, stale/duplicate ownership checks, real trigger/combat scenarios and tested view recovery. See [current validation and startup profiles](Docs/M21XMage.md). Session restoration and production/shared-machine security remain unfinished.

M2 now includes an optional local XMage rules-engine vertical slice: real hand, land, mana payment, creature, priority and targeted-instant resolution in the Angular battlefield. See [M2 validation and limits](Docs/M2XMage.md) and [local startup instructions](Docs/XMageIntegrationPlan.md). Mock replay remains the default.

A local research foundation for a modern Magic Online client. **Mock mode by default:** no MTGO installation or account is required. Official MTGO integration is disabled; an independent local XMage engine is optional.

An **optional XMage local-engine spike** is now available from Match → Gameplay source. The default remains mock replay. XMage is an independent game server with its own rules engine; it does not connect to MTGO accounts or matches. See [feasibility and recommendation](Docs/XMageFeasibility.md), [architecture](Docs/XMageArchitecture.md), and [repeatable setup/tests](Docs/XMageIntegrationPlan.md).

Prepare and run its isolated server and Java bridge in separate terminals, using the runbook. The bridge then serves localhost:5280; the existing .NET host and Angular app remain the frontend. The verified spike covers real player-visible hands/battlefield, a legal land play and priority exchange. More complex decisions and recovery remain incomplete. No upstream binaries or card images are committed.

Requires .NET SDK 10.0.302 (or later 10.0 patch) and Node 24.15+ with npm. From the repository root:

```powershell
dotnet restore MtgoNext.sln
dotnet test MtgoNext.sln -c Release
dotnet run --project src/MtgoNext.Host
```

In a second terminal:

```powershell
cd src/frontend
npm.cmd ci
npm.cmd start
```

Run `powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/Open-Client.ps1` from the repository root. It opens and pairs http://localhost:4200 using a one-time grant. The backend listens at http://127.0.0.1:5274; the Angular proxy provides same-origin authenticated API/SSE access. Stop both terminals with Ctrl+C. Re-pair after a backend restart; Java bridge credentials never enter Angular.

With both services running and a fresh backend session, `node scripts/smoke.mjs` from the repository root runs the HTTP integration checks. It advances the replay to completion; restart the backend afterward for interactive exploration.

Browse 24 real card names in Collection using search, color/type filters, sorting and 12-card pages. Ownership is mock data. In Deckbuilder, name the draft, add/remove cards, move copies between mainboard/sideboard, and save locally. Saved decks survive backend restarts in `.local/deck.json`. Only one draft is stored; unsaved changes remain in the editor until refresh.

Expand Import / export deck to paste quantity/name lines, such as `4 Lightning Bolt`, with a `Sideboard` heading or `SB:` prefix. Import replaces the editor draft only when the entire text validates against the local catalog and inventory. Export generates text or downloads a `.txt` file. This does not validate format legality or select specific printings.

In Match, advance fixture-provided actions through twelve scripted scenarios. Select an explicit choice when targeting/ordering is presented. The deliberate sequence gap is safe because events carry complete snapshots. The disconnected fixture offers only a mock reconnect. Service restart resets replay, while saved decks remain. Settings persist theme/card scale in browser storage.

For isolated smoke checks, launch the backend with `dotnet run --project src/MtgoNext.Host -- --DeckPath C:/Users/xerio/mtgo2.0/.local/smoke/deck.json`. The smoke script saves a test draft, so use this isolated path to preserve your regular draft. Persistence uses atomic file replacement for one backend process; corrupt saved data is reported without being overwritten.

```powershell
dotnet build MtgoNext.sln -c Release
cd src/frontend
npm.cmd test
npm.cmd run build
```

Read [feasibility](Docs/FeasibilityStudy.md), [architecture](Docs/Architecture.md), [capability matrix](Docs/SDKCapabilityMatrix.md), [roadmap](Docs/DevelopmentRoadmap.md), and [validation/progress](Docs/Progress.md).

Layout: `src/MtgoNext.Domain`, `Application`, `Mock`, `Sdk` and `Host`; `src/frontend` Angular application; `fixtures/match.json`; `tests/MtgoNext.Tests`; `Docs/Decisions`.

No project-wide distribution license has been chosen by the owner. No SDK code is included. Card names refer to real Magic cards; collection ownership and replay fixtures are mock data. Optional XMage gameplay and rules text come from the separately prepared local engine. CSS artwork remains original placeholders; no official card artwork is bundled. MTGO and Magic trademarks belong to their respective owners; this research application is unaffiliated.
