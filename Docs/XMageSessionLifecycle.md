# XMage session lifecycle and recovery

For the current playable lane, [M2.6 session recovery](M26SessionRecovery.md) supersedes this historical M2.2 fail-stop behavior: immediate bridge crashes can restore the original live native match with protected ownership and a new public generation. `-DisableBridgeRecovery` retains fail-stop operation. Engine-process loss remains unsupported. The original M2.2 fixture/fault tests below still use their documented non-play profiles.

M2.2 adds explicit local process ownership, bounded cleanup and the native application heartbeat. It preserves protocol v1 and does not implement engine-session restoration or automatic gameplay retry.

## Three different recoveries

| Event | Verified behavior | What it does not mean |
| --- | --- | --- |
| SSE interruption/browser refresh | Reauthorize, obtain a complete player-specific view, keep the pending decision; no gameplay POST is replayed | No engine session was recreated |
| .NET backend restart | Old API cookies become invalid; explicit pairing obtains a new cookie and reads the same independently running bridge/game | The engine was not restarted or restored |
| Bridge or XMage failure | Disable commands/fail safely; supervisor closes its remaining owned trees. Explicit restart creates a new bridge session and new game | No active match restoration, durable receipt recovery or replay |

A submitted response has a queued receipt, a transport result and possibly a later authoritative view. None is an invented Magic result. Native XMage does not return our command UUID as an authoritative action-completion event. The existing `engineAcceptance: unconfirmed` semantics remain; a fresh view and subsequent native queries establish actual state.

## Supported launch paths

The independent scripts remain available: `RunServer.ps1`, `RunBridge.ps1`, authenticated `StopBridge.ps1`. M2.2 also supplies a Windows development supervisor:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/Run-LocalEngine.ps1 -Scenario smoke
```

Requirements are the already installed JDK 21/.NET 10/Windows PowerShell; no desktop host is assumed. Prepare the pinned runtime first using the existing runbook. The supervisor starts its own server and bridge in hidden wrappers, waits for bounded readiness and writes ignored, non-secret ownership metadata/log paths beneath `.local/engine-runs/<run-id>`. It refuses occupied ports rather than adopting unknown processes.

`-UseExistingServer` explicitly borrows an already running loopback server. The supervisor owns only its bridge and will not terminate the borrowed server. Borrowing is a trust decision: listening on a known port does not authenticate a server. Prefer the owned hardened launcher for validation. Neither HTTP requests nor Angular implicitly start a process.

Run the .NET backend and Angular separately as before. After backend startup:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/Open-Client.ps1
```

This pairs the browser through a short-lived grant. New backend instances require pairing again. Node integration drivers use `scripts/local-client.mjs` explicitly as an authorized automation consumer; no privileged token enters Angular. Use a separate `--DeckPath` for mock smoke tests.

## Ownership and cleanup

`OwnedProcessJob.cs` creates Windows kill-on-close jobs containing only wrappers launched by that supervisor and their subsequently created descendants. Jobs are separate for bridge and owned server. No process is adopted or killed by a generic Java/dotnet name. The supervisor attempts authenticated bridge shutdown only when the bootstrap session matches its recorded owned session, waits up to five seconds, then closes the owned job. Closing the owned server's job terminates that development server; an unowned/borrowed server is left running.

Closing a supervisor also closes its job handles at OS process exit, so child runtime processes do not depend solely on PowerShell finally blocks. Assignment occurs immediately after `Start-Process`; the wrapper compiles before launching its long-running JVM. This development implementation has a small creation-to-assignment window and is **not** a packaged-host containment guarantee. Creation-time/suspended assignment is required by the desktop design. If assignment fails, startup fails and the newly launched wrapper is stopped. Nested-job support was exercised on this Windows machine, not certified on all Windows/security configurations.

Bridge shutdown closes HTTP, executors and heartbeat scheduling locally, then attempts native match/chat/session cleanup in a daemon worker for at most 4.5 seconds. It will not wait forever for a dead upstream server. A deadline can leave an upstream match abandoned until that server's timeout/restart; forced cleanup is not called restoration. The launcher removes its ephemeral credential on orderly completion; a force-killed launcher may leave a restricted stale file that is replaced only after exclusive ownership and a free port are established on the next start.

The development server has no newly exposed shutdown API. Its wrapper protects the empty default admin-password path with a random secret created inside the JVM, forces password-bypass test mode off, restricts H2 binding and constrains deserialization. The supervisor terminates its owned server job after the bridge's cleanup attempt. H2 restart/recovery was exercised repeatedly; no saved engine-match persistence is claimed.

## Liveness, expiry and missing acknowledgments

The headless bridge must call **`SessionImpl.ping()`**, not merely hold a JBoss socket. The original short gameplay tests did not expose the missing application ping: a later idle experiment expired both native users after a few minutes while cached views remained. M2.2 schedules native ping per peer every ten seconds after an initial five-second delay. This verified API updates native session activity. Failure causes the existing lost-peer path to invalidate decisions; it is not a reconnect or replay operation. An idle test lasting over 220 seconds followed by a legal priority action verifies the fix beyond the observed old expiry window; this is not an hours-long soak test.

The actual ordinary transporter and callback invokers both enforce a single attempt. The ordinary transporter had inherited a JBoss retry default despite the callback's existing setting. `RemotingPolicy` uses public invoker setters/getters through a small pinned-runtime compatibility accessor; if that private wrapper shape or transport changes, it fails before starting a game. It does not replace remoting. Connection timeout metadata remains bounded, and no command is retried by the .NET/Angular layer.

Bridge commands/read requests have five-second .NET timeouts. A 15-second pending-confirmation watchdog marks uncertain submissions unknown and disables the consumed ticket. Late transport failure cannot reopen a completed/disconnected game. Missing receipt snapshots fail as invalid transport data, not a successful state. A late or reordered response cannot replace a newer cached state or a retired session.

On an HTTP submission error, Angular disables actions and identifies uncertainty until an authoritative view is recovered. Full snapshot can re-enable a valid, unchanged revision after view recovery; it never reissues the action. A browser test forwarded one actual priority command, deliberately dropped its HTTP receipt, observed authoritative state, synchronized, restarted the backend and re-paired. Exactly one gameplay POST was recorded for the dropped response.

## Reproducible fault tests

For deterministic owned-tree fault testing only, launch the supervisor with `-TestControl`. The flag enables a small file-based test channel in that run's ignored directory; it accepts only `bridge`, `server`, `supervisor` or `stop`. The supervisor case deliberately kills its own process to verify OS job cleanup without a finally block. There is no network process-control endpoint or arbitrary command execution. It is disabled by default.

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/Run-LocalEngine.ps1 -Scenario smoke -TestControl
# Separate terminal, one action per fresh supervised run:
node spikes/xmage/supervisor-fault.mjs bridge
node spikes/xmage/supervisor-fault.mjs server
node spikes/xmage/supervisor-fault.mjs supervisor
node spikes/xmage/supervisor-fault.mjs stop
```

The driver verifies that the current game belongs to that recorded run before requesting a fault, then asserts the three owned engine ports close, .NET returns 503 and mock collection remains available. Start a new supervisor explicitly for each next test; no action is automatically replayed. Fault-control files are not a desktop security API and do not grant rights beyond the current user's ability to terminate their own development processes.

`backend-restart-browser.mjs` prints a readiness marker, waits for the developer/test harness to stop and restart only the owned backend, checks old-cookie rejection and re-pairs to the same engine game. `heartbeat-smoke.mjs` requires an idle priority prompt and checks connected state plus a subsequent real decision after 220 seconds. `api-security.mjs`, existing gameplay/recovery/trigger/combat drivers and the original mock smoke remain separate checks. Distinguish their actual engine observations from unit tests that simulate transport failures, delayed receipts, cancellation and terminal decision races.

## Not implemented

There is no persistent native session-token store, automatic bridge reconnect, account restoration, game replay, reliable match continuation after engine restart, public matchmaking or desktop installer. Native restoration parameters were inspected, but their anonymous-host takeover semantics and current lifecycle were not adopted. Any future restoration needs a separately authenticated native session design and end-to-end tests, not reuse of old command IDs or cached cards.
