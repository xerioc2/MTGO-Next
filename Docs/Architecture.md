# Architecture

## Current scope index — M5.0 audit

The approved application baseline is **M4.9, 0.21.0-alpha.1 / 7698d03**: Electron Windows portable, Angular DOM table, .NET host, isolated JSON Java bridge/XMage authority, local SQLite decks and a separately authenticated private account/lobby/competition service. Mock remains independent. Natural + Grouped, physical player piles, separate Command and manual decisions are retained. [The M5.0 audit](M50PlayerFacingFeatureAudit.md) and [roadmap](M50ImplementationRoadmap.md) distinguish implementation from evidence; no architecture or application changes occur in M5.0.

The milestone notes below are chronological history, not a current absence list. In particular, the reproduced M2.7 callback-loss mechanism received its bounded correction and [passed frozen-cohort soak](M271EnduranceResults.md); later catalog/decision, multiplayer, Limited, competition and presentation reports supersede earlier work plans. Remaining peer-crash, platform, privacy and release gates keep their stated scopes. Secure Linux delivery and lost Cloud changes are separately inventoried, not inferred from the framework choices. M5.1 waits for owner review.

M2.7 adds optional bounded decision metadata journals across the existing Java/.NET/SSE/Angular pipeline and read-only stall evidence collection. Journals contain correlation IDs/status/counters, never engine objects, hidden choices or authentication data. Native engine query creation timestamps and rules acknowledgments are not supplied by the verified client contract; transport returns remain unconfirmed. [Decision delivery](M27DecisionDelivery.md) records an unforced native human wait without a fresh viewer callback, before normalization. The original root cause remains unresolved. Diagnostic failures cannot change legal actions or trigger automatic gameplay/recovery. The required run failed at 54.85 minutes; [validation](M27EnduranceValidation.md) preserves it separately from the later short native-stall reproduction. M2.7 is partially complete.

Tracing is off by default. Application `IDecisionTrace` carries normalized scalar metadata independently of adapters; the optional XMage/.NET/Java writers keep four approximately 8 MiB segments, and the browser keeps a 2,048-row opt-in ring. JVM observation exports numeric GC data and sanitized warning/error codes only. Test-only authenticated callback controls hold/duplicate already-received native events; they are absent in normal launch. The browser test harness uses guarded DOM activation to avoid cancelled pointer gestures during stream expiry, and never repeats a started request. That test mechanism changes neither product controls nor the authoritative rules/projection boundary.

M2.6 adds owner-bound native bridge recovery, fresh decision generations, table-bound recovered sideboarding, authorized decision-card candidates and bounded runtime diagnostics. Native reconnection retains the original live XMage server/table/player; engine-process failure remains match loss. Application/domain records contain normalized immutable data and no Java dependencies. Angular DOM, explicit priority, mock mode and the deck library remain. See [recovery and security boundaries](M26SessionRecovery.md), [soak methodology](M26SoakTesting.md), [decision coverage](M26DecisionCoverage.md) and [player review](M26PlayerExperience.md).

M2.5 adds an optional local match lifecycle through `IMatchLifecycleProvider` and normalized immutable match/deck/sideboard DTOs. The existing SQLite library is now wired for saved-deck selection, import and stable-ID/revision resolution in the match panel. XMage validates Modern decks and temporary sideboards, controls London mulligans, starts following games and supplies final best-of-three results. Angular keeps its DOM renderer and explicit decision controls. See [playable alpha](M25PlayableAlpha.md), [native lifecycle/contracts](M25MatchLifecycle.md) and [recovery/measurements](M25SessionReliability.md). Broader M1.2 bulk catalog/library editing remains incomplete.

M2.4 expands verified native combat/target/replacement coverage and adds a small OnPush `GameCard` presentation component, separated DOM lanes, snapshot-derived inspection and a coalesced SVG relationship overlay. Immutable state and legal actions remain independent of CSS motion and geometry. [Gameplay report](M24GameplayAndUX.md), [coverage](M24RulesCoverage.md) and [battlefield design](M24BattlefieldDesign.md) describe actual evidence and remaining limits. No renderer migration, new engine, authentication bypass or multiplayer deployment was introduced.

M2.2 secures every application API route with per-launch automation capabilities or paired HttpOnly browser sessions, adds owned Windows process supervision and verifies native heartbeat/retry policies. See [transport audit](M22TransportSecurity.md), [desktop boundary](DesktopSecurityDesign.md) and [session lifecycle](XMageSessionLifecycle.md). API pairing is a local capability exchange, not an account platform. .NET/Angular DOM/provider boundaries and mock functionality remain; upstream anonymous Java serialization is still a documented deployment risk.

M2.1 adds [versioned XMage decisions](XMageDecisionProtocol.md), [per-launch bridge authentication](XMageBridgeSecurity.md), separate submission/view lifecycles and retired-session ordering guards. [Executed M2.1 report](M21XMage.md) covers real trigger/combat scenarios and recovery limits. Existing .NET providers, optional engine routes, Angular DOM, mock mode and collection/deck workflows are preserved.

The optional independent XMage gameplay spike adds `MtgoNext.XMage` and an isolated headless Java bridge. Existing mock routes/providers and collection/deck behavior remain intact. See [XMageArchitecture.md](XMageArchitecture.md) for the original boundary and limitations. M2.5 wires the retained `MtgoNext.Data` library only for the documented alpha workflow; it does not certify the unfinished bulk catalog/virtualization milestone.

M0 is a modular monolith: one .NET 10 ASP.NET Core service, one Angular 21 frontend, and independently testable domain/application/mock projects. The SDK adapter project has only a disabled availability declaration. No SDK dependency or installation inspection occurs.

```text
Angular DOM + signals + OnPush + tracked card IDs
    | authenticated REST decisions and complete snapshot SSE
ASP.NET Core loopback host / application provider contracts
    |-- Mock replay adapter <--- local JSON fixtures
    |-- Local SQLite deck library
    `-- Optional XMageAdapter --- loopback JSON ---> headless Java bridge
                                                       | native SessionImpl
                                                       `-- local XMage server
Domain records remain independent of all adapters.
Official MTGO SDK adapter remains disabled.
```

## Boundaries

Domain owns immutable records for players, zones, card instances, permanent state, attachments/counters, stack entries, choices and commands. Application defines IGameStateProvider, IGameActionProvider, ICollectionProvider, IDeckProvider and ISessionProvider. These are project contracts, not SDK APIs. Contracts intentionally represent supplied choices rather than infer Magic legality. M0 fixtures provide only a small subset of the possible game states.

Mock owns scripted transitions, the 24-card mock catalog with real card names and local single-deck persistence. Host is the composition root and transport. Frontend handles selection/rendering and dispatches action identifiers with selected choice IDs. Future target sets and combat declarations can use explicit fixture-provided choice IDs; comprehensive gameplay and ordering permutations require expanded contracts/fixtures in M2. Timers are sampled fixture values, not an authoritative running clock.

## Ordering and recovery

In the optional playable engine lane, a protected Windows-owner recovery record supplies native reconnection metadata only. The Java bridge verifies original server-instance/table/seats, attaches the owned native sessions and waits for fresh native views/queries. It rotates the public session and decision generation; .NET rejects old or unrelated restored lineage, and Angular disables stale controls until fresh state arrives. A standalone sideboard decision can exist before a post-recovery GameView. No uncertain action is replayed. The mutation executor is bounded to 128 queued tasks; SSE keeps only the latest view per subscriber and promptly detects dead connections. See M2.6 for the finite recovery window and unresolved anonymous-remoting risks.

Commands carry unique ID, game ID and expected sequence. ReplayAdapter serializes mutations under a lock, rejects stale/unavailable/invalid actions and remembers at most 256 receipts. Duplicate IDs with the same payload return the original result; changed payloads are rejected. Receipt eviction means idempotency is bounded and session-local, not a server guarantee. Stale command retries cannot advance the replay.

Every SSE event is a complete immutable snapshot. One channel slot per subscriber drops superseded snapshots, never accumulates deltas. Subscribe before reading the initial snapshot; frontend rejects older state and keeps equal-sequence state unchanged, including races between HTTP and SSE. A current equal-sequence full snapshot can re-establish connection health after SSE reopens; reopening alone cannot enable old controls. Browser EventSource reconnect establishes a new full snapshot; explicit synchronization fetches another. StateCursor additionally specifies delta ordering and requests a full snapshot across gaps. Recovery cannot fabricate state. Disconnection disables engine decisions; the mock reconnect fixture remains independent.

## Hidden information

Projection is an adapter responsibility before transport. Hidden card identities are null and hidden zones expose counts. Mock fixture loading rejects hidden named cards. The UI also filters invisible cards; this is defense in depth, never the privacy boundary. No opponent hidden identities are logged. A future live adapter must validate every property, zone and spectator perspective before serialization.

## Transport and local security

Every .NET API route requires the local automation capability or a paired HttpOnly browser session. XMage HTTP separately requires an ephemeral backend-only bearer token; the Windows bootstrap file has a user-only DACL and is removed on orderly shutdown. Engine routes retain Host/Origin/fetch-site/body-size guards. These application boundaries do not authenticate upstream XMage anonymous remoting or isolate malicious software running as the current user. See the security model before considering shared-machine or network deployment.

REST plus SSE carries one-direction complete snapshots and infrequent commands. Request cancellation and stream teardown dispose subscriptions. All API paths now require a per-launch automation capability or a paired HttpOnly browser cookie; JSON/Origin/Host/fetch-site rules protect mutations and reads without CORS grants. Streams rotate to reauthorize and never replay commands. Kestrel and Java listeners remain loopback-only, including H2's formerly wildcard automatic listener. The optional Windows supervisor owns child jobs, while native anonymous Java remoting remains a separate high-risk boundary requiring authentication/isolation before shared-machine deployment. See the M2.2 transport audit and desktop design; no desktop account host exists yet.

## Frontend rendering

The optional [XMage adapter architecture](XMageArchitecture.md) now has a [validated M2 vertical slice](M2XMage.md): Angular DOM controls submit engine-provided decisions through .NET REST, and player-filtered authoritative snapshots return through SSE. The mock provider and collection/deck services remain independent. No Magic rules or engine objects enter the frontend.

The isolated [HEX UX and renderer study](BattlefieldUXResearch.md) now compares DOM transforms, Canvas 2D and PixiJS/WebGL with executed measurements. Retain the existing Angular/DOM application. A future renderer-neutral battlefield scene may support an optional dense-board renderer; snapshots, manual priority and decisions remain independent of animations. See ADR 0003. No production renderer or dependency was changed for this research.

Choose DOM components initially for accessible text, focus, forms and inspectable layout. Angular signals, OnPush and stable IDs limit unrelated work. Canvas would reduce element counts in huge battlefields but requires custom hit-testing, accessibility and text scaling. SVG supports crisp target edges but can become expensive with thousands of elements. M2 should measure realistic boards before adding an SVG target overlay or Canvas rendering. The collection now uses 12-card paging with combined filters and sorting. Full virtualization, drag/drop, keyboard gameplay controls and persisted panel layouts remain M1/M2 work. The match controls have a basic resizable panel; responsive breakpoints stack panels on narrow screens.

## Desktop and persistence

Browser-hosted local execution is the validated M0 host. Tauri supports external binary sidecars, making it a candidate for the .NET service, but requires Rust tooling, target-specific packaging, WebView setup, lifecycle handling and signing. WebView2 with a .NET host is a Windows-specific alternative. Electron adds a bundled runtime and larger footprint. Defer final host selection until packaged lifecycle prototypes are measured. [Tauri sidecar documentation](https://v2.tauri.app/develop/sidecar/).

The local SQLite library retains saved decks with stable IDs/revisions and idempotent starter seeds; legacy draft migration preserves the original editor. Theme and card scale use browser preferences. The original draft also persists in ignored `.local/deck.json` using validate/write-temporary/replace semantics; invalid saves do not replace the previous deck. Startup reports corrupt saved files without replacing them. API pairing and the bridge use separate local capabilities. M2.6 native recovery metadata is encrypted and bound to the Windows owner; no official MTGO account credentials are used. No updater or installer is implemented.

## Diagnostics and reliability

Host uses structured JSON logs and global problem details. UI has visible errors, stale connection feedback and top-level startup error handling. M2.6 adds authenticated .NET/bridge scalar resource diagnostics and repeatable OS/JVM/CDP measurements. The actual 85.73-minute run completed 25 games but failed its two-hour target on missing native decision delivery; finite memory observations do not establish indefinite stability. Graceful host shutdown uses ASP.NET Core lifetime cancellation; stream cleanup runs in finally. The bridge bounds mutation queues, snapshot subscriptions, receipts and log history, and uses SSE heartbeats to release dead subscribers. See [executed measurements and capacities](M26SoakTesting.md). Upstream anonymous remoting remains local-only and unsuitable for public deployment.

## M2.3 gameplay extension

The optional XMage lane now transports native scalar/vector amounts, keyed choices, mana-pool responses, selected targets, combat groups and public exile. The application contracts remain adapter-independent immutable DTOs; no Java objects or rules enter Angular/.NET. A complete Chrome-driven engine turn covers Counterspell, two blockers, a combat trick, damage assignment, stack responses, target invalidation and cleanup. Existing local authentication, supervision, session binding and uncertain-command behavior are unchanged. See [M2.3 gameplay](M23AdvancedGameplay.md) and [decision coverage](M23DecisionCoverage.md). Renderer remains Angular DOM. Native remoting and unverified mechanics retain their documented limitations.
