# Optional XMage architecture

M4.2 adds `IBroadcastNative`/`IPrivateWatcher` behind the private competition service. A separate headless native watcher obtains only actual `watchedHands` after the affected player explicitly grants its exact native request. Application consent additionally binds the event, broadcaster account session, player seat and current native game; independent typed hand DTOs never enter the public projector. Whitelisted frames and event metadata wait in bounded monotonic server buffers. The isolated capture window has a separate event/account-epoch capability that the local backend denies for gameplay, consent and administration. [Tournament contracts](M42Tournaments.md), [broadcast design](M42Broadcast.md), [security](M42SecurityValidation.md) and [validation](M42Validation.md) define the bounded scope. The pinned engine, M4.1.1 metadata/serialization correction, manual Player Mode and Angular DOM renderer remain.

M4.1.1 adds normalized visible stack source/rules/controller metadata, bounded native chronological history, and a separately owned pending-trigger control lane. `IEngineInteractionProvider.ControlTriggerOrderAsync` binds allowlisted commands to the authenticated session, game, player, sequence, decision and offered UUID; both adapter and bridge validate it. Temporary ordering resets before the next non-ordering human prompt. No arbitrary engine action enum or object crosses the JSON boundary. A pinned, hash-checked `GameView` metadata extension supplies public stack controllers without changing rules or original native jars. Player and delayed public history collectors remain independent. Shared Angular stack/timeline components grant no spectator actions; hover magnification stays inert. See [stack design](StackUX.md), [native ordering](TriggerOrdering.md), [safe yields](YieldPreferences.md), [history](GameLogUX.md) and [focused validation](StackValidation.md).

M3.8 adds a presentation-only DOM effects/sound layer around accepted authorized snapshots. `gameplayEffects` derives bounded cues from explicit native UUID/unique parent references, attachments, combat, life and marked-damage fields; it never derives legal actions or causes. `BattlefieldFeedback` captures geometry before Angular commits, decorates inert overlays after commit and cancels incompatible/hidden state immediately. The live state, hit targets and command protocol do not wait for animation. Original Web Audio cues are gesture-bound, optional and muted by default; artwork policy and adapter filtering are unchanged. See the [presentation contract](M38GameplayPresentation.md).

M3.9 private community tournaments and M4.0/M4.1 account-linked leagues implement the [shared competition/result/audit boundary](CommunityCompetitionPlan.md), retaining account/membership/native-seat ownership and uniquely verified native result lineage. [Historical tournament evidence](M39TournamentValidation.md) includes public-only delayed watchers; [league evidence](M41LeagueValidation.md) covers six constructed formats at explicitly different course tiers. M4.2's tournament-specific private-hand contract is documented above; league watching and public deployment remain unavailable. Private-hosting restrictions remain in force.

M3.5 extends the separate human-session gateway with [explicit private LAN hosting](M35LANMultiplayer.md) and [fingerprint/ownership boundaries](M35NetworkSecurity.md). Each Angular desktop retains its own .NET API/library; only those .NET clients connect over pinned TLS to the selected-interface gateway. Native per-human Java bridges, XMage remoting/H2 and operator control remain on the host loopback interface. Local-only is the launch default. [Executed evidence](M35DesktopValidation.md) separates same-Windows-OS gameplay, isolated guest transport and unavailable two-Windows-machine/public deployment certification. The mock adapter, offline application and immutable native-authoritative snapshot/decision contracts remain.

M2.9 extends the same optional adapter with [Commander roles](CommanderIntegration.md) and [multiplayer state/lifecycle](MultiplayerArchitecture.md): native two/four-seat local games, dynamic player/command-zone views, elimination distinct from global results, and explicit owned-table termination. Domain contracts remain Java-independent and old saved entries retain their main/sideboard meaning. [Current validation](CommanderValidation.md) separates complete games, initialized variants, six-format regressions and remaining limits.

The [portable Windows alpha](DesktopDelivery.md) adds an Electron shell and self-contained supervisor around the existing Angular DOM/.NET/Java stack. Player Mode defaults to the real local engine and offers an explicit native computer opponent; mock replay remains selectable. Main-process protected cookie pairing replaces a desktop URL-grant handoff. `IEngineCapabilityProvider` / normalized `EngineCapabilities` expose only public native inventory metadata through the authenticated adapter. `NativeDecisionRegistry` centralizes generic decision recognition and pauses every unhandled native dialog. The [0.4.0 multi-format slice](MultiFormatAlpha.md) adds the full pinned native card catalog, deck editor, six constructed workflows and generic pile/X-mana contracts. [All native callbacks and advertised formats](XMageCapabilityMatrix.md) remain classified as partial or unavailable; representative full matches do not imply every-card support. Multiplayer/limited workflows are not implied by engine metadata.

Public native metadata is exported at build time into a packaged, hash-covered NDJSON file. The existing .NET data service imports it transactionally into SQLite while preserving inventory/decks and old referenced identities. The authenticated card/deck APIs serve the Angular library; they never turn metadata into legal game actions. A selected native printing maps back to `DeckCardInfo` at the isolated adapter. Match format is an additive workflow identifier passed to the native validator and preserved in protected recovery metadata. Generic `GameDecision.Groups` projects only authorized choice cards, revalidates hidden fields in .NET and uses an Angular card-group component with explicit manual responses. Application/domain contracts remain independent of native classes.

M2.7.1 adds an opt-in [native callback diagnostic build](M271NativeCallbackInvestigation.md), with safe query/session/callback correlation through the existing Java/.NET/SSE/Angular path. The optional XMage lane also registers `BoundedJavaSerializationManager` through the public JBoss serialization interface in normal and diagnostic launches. It preserves wire encoding and the existing resource policy while counting bytes/references per remoting message, preventing the demonstrated connection-lifetime filter rejection. Other deserialization retains the global policy. A late same-game restored startup event preserves a newer authoritative query; it cannot clear its ticket. The browser uses explicit backend/authentication/pairing/engine/session/synchronization statuses. The [evidence report](M271RootCauseEvidence.md) distinguishes reproduced defects from unproven attribution of older individual stalls. Application boundaries and the mock adapter remain unchanged.

M2.6's current recovery, decision-card and resource contracts are in [session recovery](M26SessionRecovery.md), [decision coverage](M26DecisionCoverage.md) and [soak testing](M26SoakTesting.md). They supersede the historical no-restoration statements below for the optional `play` lane. Actual engine restart remains unsupported; the original engine boundary is unchanged.

For the current M2.5 local playable alpha, see [match/deck/sideboard contracts](M25MatchLifecycle.md), [launch and verified gameplay](M25PlayableAlpha.md) and [recovery research](M25SessionReliability.md). The original spike boundary below is preserved; the optional match lane now uses the retained SQLite deck library without replacing the application backend.

Current M2.1 contracts/security/recovery are specified in [XMageDecisionProtocol.md](XMageDecisionProtocol.md), [XMageBridgeSecurity.md](XMageBridgeSecurity.md) and [M21XMage.md](M21XMage.md).

The XMage spike preserves Angular 21, .NET 10, the mock provider and REST/SSE. It adds no MTGO connection and does not replace collection/deck services. M1.2 catalog/library work remains separate and unfinished.

```text
Angular Match source selector (mock by default)
  ├─ existing /api/state, /commands, /events → ReplayAdapter
  └─ /api/xmage/state, /commands, /events
       → .NET XMageAdapter → loopback HTTP/JSON → HeadlessBridge
            → Mage.Common SessionImpl → local JBoss bisocket → XMage server
```

## Implemented interfaces

The existing `IGameStateProvider`, `IGameActionProvider` and `ISessionProvider` remain independent of Java. The optional `IEngineStateStream` adds asynchronous initial snapshot and full-snapshot enumeration:

```csharp
public interface IEngineStateStream
{
    Task<GameSnapshot> ReadAsync(CancellationToken cancellationToken);
    IAsyncEnumerable<GameSnapshot> WatchAsync(CancellationToken cancellationToken);
}
```

`XMageAdapter` implements these interfaces, validates bridge projections and caches the latest snapshot. The host retains an explicitly separate `/api/xmage` route group so the spike never changes the behavior of existing mock endpoints. No runtime is launched implicitly by a browser request. The bridge URI is fixed to `http://127.0.0.1:5280/` for the spike.

`IMatchLifecycleProvider` retains normalized start/status/control and adds `SubmitMatchDecisionAsync(MatchDecision, CancellationToken)`. `MatchDecision` binds command UUID, protocol/public generation, native table/player, fresh decision UUID, expected revision and bounded quantity responses. It supports recovered native sideboarding when no player GameView exists. `RecoveryInfo` carries only stage/previous public generation/uncertainty/error; native restore credentials stay inside the protected Java launcher boundary. Optional `GameDecision.Candidates` contains current viewer-authorized choice cards; physical snapshot zones and counts remain separate. `EngineDiagnostics` is an authenticated scalar resource whitelist, not a generic engine inspection API.

`IEngineRecoveryProvider.RequestRecoveryAsync` accepts a normalized generation/game/player/decision/sequence-bound lifecycle request. Native `MatchInfo.CanRecover` advertises whether a protected, supervised uncertain session can be recovered. It does not add a Magic action. The bridge preserves its native sessions during this explicit exit; the owned supervisor uses the same bounded restoration path as crash recovery. The new generation invalidates old commands. Standalone/unmanaged or exhausted supervisors do not advertise this control, and the browser never starts a runtime or sends a native restore secret.

## JSON boundary

M3.3 adds optional `IEngineInteractionProvider` operations alongside the existing game-action provider. A decision-browse request carries session/game/player/decision/revision, query and offset; it changes only a bounded window over retained native offers. Choosing an offer still uses the ordinary one-use game command. The native value never becomes a browser-supplied free-text answer.

Owned `UserRequestMessage` consent occupies `EngineContext.Requests`, a separate lane from `GameDecision`. A response carries its own command ID plus session/game/player/request/revision and an offered button ID. The bridge retains the native related-user/action values and permits only verified hand/rollback actions; null means native dismissal without RPC. Unknown management requests have no live controls. Disconnects and new games retire the old lane; uncertainty never triggers replay. The authenticated `/privacy` operation accepts only an optional boolean to allow/block requests, or null to revoke the authenticated player's hand permissions. It cannot carry an arbitrary action or target user.

Controlled native sessions supply manual `UserData` through `Connection.setUserData` before `SessionImpl.connectStart`, whose existing login contract forwards it before reporting a connected session, including restoration. This disables automatic targets, trigger ordering, remembered replacement choices, mana spending, first mana ability and skip-step preferences. An earlier candidate included an extra post-connect preference RPC and failed recovery; the login-contract implementation passed real bridge recovery with the native game preserved and zero commands replayed. This comparison does not establish every detail of the earlier failure's internal cause. Allowing hand requests is explicit and preserves the manual settings. Native computer seats retain their own engine behavior. See [decision audit](M33DecisionCoverage.md) for the pinned default correction, X-mana investigation and coverage limits.

The Java process serializes only freshly constructed maps containing approved scalar/array fields. It does not serialize a `Game`, `GameView`, `Player`, arbitrary Java class or callback object with Gson. Java-serialized protocol objects never reach .NET or the browser.

| XMage source | MTGO Next projection |
| --- | --- |
| Player-specific `GameView` | Existing full immutable `GameSnapshot`, own player first |
| Player IDs/names/life/clock | `Players`; counters currently omitted/empty |
| `getMyHand()` | Visible own-hand instances |
| Opponent `handCount`, both `libraryCount` | Counts only; no opponent-hand or library card objects |
| Public player battlefield/graveyard | Explicit card projection; face-down/hide-info identities redacted |
| Turn/step, active/priority players | Turn/phase and identity references |
| Public stack | Labels and target UUIDs; controller/costs not fully mapped yet |
| `getCanPlayObjects()` during `GAME_SELECT` | Allowlisted UUID responses; no local legality inference |
| `GAME_ASK` | Callback's Boolean response options |
| `GAME_TARGET` target IDs | Only UUIDs listed in that callback |
| `GAME_PLAY_MANA` | Upstream playable-object UUIDs or Boolean cancel; engine validates payment |
| `GAME_CHOOSE_ABILITY` | UUIDs and labels from `AbilityPickerView.getChoices()` |
| Viewer game chat | Public `GAME` log text from this game's chat only |

This is a deliberately narrow duel projection. Owner/controller distinction for control-changing effects, attachments, counters, exile/command objects, authorized reveals, advanced mana choices and combat graphs require richer mapping before general gameplay. It must not be advertised as a complete engine contract. [M2 validation](M2XMage.md) certifies only basic Mountain payment, Raging Goblin and targeted Lightning Bolt resolution.

## Decisions and sequencing

Each peer processes callbacks under a lock with independent view/query watermarks and bounded recent event deduplication. Late public chat is not dropped by a global watermark. The bridge generates its own increasing projection sequence. Commands must match protocol version, per-launch session, viewer player, game, decision UUID and current sequence, use an allowlisted response identifier and have an empty choice array in v1. The receipt cache is bounded to 256 IDs; repeating an ID returns its original receipt, while changing its payload or reusing a consumed ticket under a new ID is rejected.

Submission clears the decision buttons and publishes an in-flight projection. Acceptance means **queued for upstream submission**, not that an action resolved. A subsequent XMage callback is authoritative for the resulting game state. HTTP receipt snapshots do not fabricate card moves, life changes, clocks or priority.

The bridge owns one normal human viewer session and a separate human harness session. The harness keeps its opening hand, chooses itself when asked for a starting player, passes/finishes `GAME_SELECT` prompts and chooses an engine-offered discard in cleanup. It does not play cards or run any rules. Its view is never serialized. The M2 smoke driver selects the viewer as starting player when offered, keeps seven, and chooses only engine-offered responses for land, creature, mana and targeted instant. Shuffling/turn selection remain engine-controlled.

## Transport and lifecycle

The Java HTTP listener binds `127.0.0.1:5280`. Server remoting primary and secondary listeners bind `127.0.0.1:17181` and `17182`; these bindings were verified with the OS socket table. Java SSE uses bounded one-slot per-subscriber queues, at most eight stream admission slots, a fixed HTTP executor and heartbeat comments. Superseded snapshots are dropped; there is no unbounded event history. The log is capped at 80 lines.

.NET reads full bridge snapshots, rejects forbidden hand/library projections, forwards normalized events and returns a clear 503 if the optional bridge cannot be reached. HTTP reads/commands have a five-second timeout; stream lifetime uses request cancellation. On source changes, Angular closes the old stream and ignores callbacks from it, resets ordering for the new source and leaves collection/deck state alone. A failed source switch preserves the current mock state.

The local endpoints are a development-only control surface. M2.1 requires a per-launch credential on every Java endpoint, rejects browser Origin headers, checks Host/routes/methods and limits connections/body sizes/time. The browser goes through .NET's engine-route policy and never sees the token. This is not complete hostile-machine isolation: the .NET development API and upstream anonymous remoting still need deployment-specific authentication/isolation. Supervision, dependency review and binary negotiation remain before packaging. Do not expose Java remoting to remote peers.

The local JSON-only `POST /shutdown` endpoint (not forwarded by .NET) exits through the JVM shutdown hook. It quits both game sessions, leaves game chat, disconnects, and closes HTTP and response executors. Startup failures also trigger cleanup. Forced process termination may skip the hook, leaving server games waiting until the server restarts/timeouts. Unique user names prevent restoration of old games but do not free force-abandoned game threads. No reliable server-session recovery or restart supervision has been implemented. M2's lifecycle smoke verifies orderly bridge exit and continued mock availability.

## Why a separate Java bridge

It uses XMage's actual Java contracts and existing card implementations, pins version coupling to one process boundary, and lets the frontend remain accessible web UI. Direct .NET protocol emulation would couple our application to Java serialization and private callback details. A fork adding a JSON server API could eventually remove one hop but would create a larger upstream-maintenance burden; no such fork is needed for the spike.
