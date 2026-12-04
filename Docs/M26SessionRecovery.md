# M2.6 session recovery

M2.6 adds native Java-bridge crash recovery while the original local XMage server remains alive. Angular, .NET, the mock adapter and the independent rules engine retain their existing boundaries. Recovery never rebuilds a Magic game from UI snapshots and never retries a gameplay command.

The long run also exposed an actual missed mana-decision update after 25 completed games. Native restoration preserved that exact game, table and player and returned a fresh remaining-cost decision. The original red payment had already executed; it was not replayed. A fresh UI action advanced the game. The two-hour endurance target failed at 85.73 minutes, and the underlying delivery cause remains unresolved; see [the executed measurements](M26SoakTesting.md).

For this condition the supervised playable lane advertises **Recover session** only with a current unknown/failed/disconnected decision and protected recovery data. The authenticated request binds protocol, public generation, game/player, decision UUID and exact sequence. It preserves native sessions during bounded bridge shutdown; the owned supervisor's existing restoration path rotates the public generation and obtains fresh native decisions. Normal shutdown still ends the match. Recovery is explicit: an unfinished cast may be cancelled by XMage. Standalone/unmanaged bridges and exhausted restart budgets do not advertise the control.

The test-only `-TestControl` mode can omit one actual incoming decision callback to reproduce a missing-delivery condition. It does not change engine state or invent a response. That endpoint remains bridge-authenticated, is absent from the .NET API, and returns 404 when test controls are disabled. Normal gameplay never drops callbacks intentionally.

A committed recovery schedules its bridge exit even if its HTTP acknowledgment cannot be delivered. The bounded suite also deliberately closes a committed recovery response before sending headers, using a bridge-authenticated test-only header. It waits for the same native game/table/player and a new decision, then submits only a fresh explicit action. This avoids stranding an already-invalidated bridge when the recovery receipt is lost; it does not retry the lifecycle request or the earlier gameplay action.

## Native contracts and ownership

The inspected upstream source remains `3094d3759325641498c084f912e33b2149e65143`, with the separately pinned 1.4.63-V2 runtime/build described in [the integration plan](XMageIntegrationPlan.md). The binary archive's Git commit remains unverified.

The upstream [`SessionImpl`](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Common/src/main/java/mage/remote/SessionImpl.java) accepts `setRestoreSessionId` before `connectStart`. [`Session.connectUserHandling`](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Server/src/main/java/mage/server/Session.java) can re-associate the original user with a replacement connection and rotates its native session. [`User.onReconnect`](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Server/src/main/java/mage/server/User.java) re-announces joined tables, game sessions and outstanding sideboarding, initializes the player view and wakes a blocked player response. The existing SDK callback machinery remains headless; no Swing desktop window is launched.

The native anonymous configuration also permits same-host restoration. It is **not a strong player authentication boundary**. The application therefore protects both original identities and checks the original server/table/seats before attaching either saved identity:

1. A protected record binds the Windows owner, old public bridge generation, random main-room UUID, client version, table, known player IDs/names and temporary match decks.
2. A disposable anonymous connection checks the same server-instance room UUID, version and exact original table/seat bindings.
3. Original native sessions reconnect using their saved native restore credentials. The viewer must still be the native table owner and have the original player/seat binding.
4. Opponent-policy callbacks are deferred until both connections and ownership checks succeed. A fresh native player view and native decision, or a native sideboarding callback, must arrive before restoration is published as complete.
5. New public bridge authentication, session generation and decision IDs invalidate pre-failure browser commands. .NET and Angular validate restored table/player/history lineage before accepting the new generation automatically.

The room UUID detects an ordinary server restart; it is not cryptographic attestation against malicious local software. Same-user malware, administrator compromise, hostile anonymous remoting and arbitrary modified upstream servers remain outside this local prototype's security claim.

## Protected recovery record

`RunBridge.ps1` creates a 32-byte AES key protected by Windows DPAPI `CurrentUser`. `recovery-key.bin` and the AES-256-GCM `recovery.enc` record live under the existing owner-only `.local/xmage-private` ACL. GCM authenticates the schema and Windows SID. The launcher rejects reparse-point files/directories; the Java vault bounds record size, rejects symlinks, checks owner/schema/age and replaces files atomically. Keys are provided to the owned child through its environment, never command arguments, browser DTOs, URLs or logs.

Only native reconnection and match identity metadata is retained. There are no serialized engine objects, UI game snapshots or executable action logs. Historical completed-game labels may be retained for display; live views, scores and decisions must come from the server. Regular fresh states and native heartbeats update the record. A pending submission is marked uncertain before sending upstream. An interruption can therefore conservatively report uncertainty even when no action executed.

The record expires after **120 seconds** without refresh. Restoration has a **25-second** authoritative-decision deadline after attachment. This is immediate crash recovery, not durable match persistence or a supported long outage. Native user expiry, match completion/removal, clock expiry and unsupported prompts can still prevent resumption. Expired, damaged, wrong-owner, wrong-engine or wrong-seat data fails closed.

## Failure behavior

| Failure | Recovery path and limits |
| --- | --- |
| Browser reload / missed SSE | Read the current full snapshot and reconnect SSE. Controls stay disabled until a current snapshot arrives, including when its sequence equals the last displayed snapshot. No gameplay POST is retried. |
| .NET restart | Java/XMage continue independently. Re-pair the browser to the new API launch, then read the current bridge generation/game. Old API cookies remain invalid. |
| Abrupt Java bridge termination | The supervisor retains its owned server and makes bounded restore attempts using the protected record. A verified new generation can restore the same table/game/player and fresh native decisions. |
| Bridge failure during targeting | Native `User.onReconnect` can cancel an unfinished spell announcement. The verified target-recovery test observed the exact spell returned to hand and a fresh priority decision. The bridge does not restore or replay the old cast. |
| Bridge failure during sideboarding | The native table callback supplies the actual sideboard pool. A new table/player/generation/revision-bound sideboard decision is usable without fabricating a GameView; the next game comes from native `START_GAME`. |
| Lost acknowledgment | Synchronize and inspect the authoritative state. Recovery displays an uncertainty notice when appropriate. No receipt or action is replayed automatically. |
| Actual engine process failure | The active match is lost. For an owned server, the supervisor records a sanitized engine-loss reason and ends its bridge; the API reports HTTP 503 and that the match cannot be rebuilt from UI state. A borrowed server disappearing instead leaves an invalidated disconnected bridge view until explicit cleanup; its old commands are rejected. |
| Supervisor failure | Windows owned jobs close its children. If it owned the server, this is engine failure. A borrowed server is never killed. |

XMage's game/replay storage and replay-navigation APIs are not a supported way to resume active ownership, live sessions, pending decisions and the complete match after server termination. No engine-restart restoration is implemented or claimed.

## Run and repeat recovery checks

Use the existing .NET and Angular startup/pairing instructions. The default playable supervisor now enables at most three bridge restoration attempts:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/Run-LocalEngine.ps1 -Scenario play
```

`-DisableBridgeRecovery` retains the previous fail-stop behavior. `-MaxBridgeRestores 0..5` bounds attempts for the supervisor's lifetime. Normal shutdown clears the recovery record and ends the match; it does not trigger restoration. A standalone explicit restoration requires the original server to be running:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/Run-LocalEngine.ps1 -Scenario play -UseExistingServer -Restore
```

Fresh launch refuses a pending interrupted-session record. `-ForgetRecovery` explicitly discards that record and rotates its protected key to start a new lobby; it does not recreate the abandoned match. This also provides an explicit escape from a damaged DPAPI key after abandoning recovery. Only use it after deciding to abandon that local test session. Recovery options apply only to `play`.

For destructive, isolated fault tests, use isolated application storage and an owned test-control supervisor. These commands interrupt only the selected supervisor's bridge:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/Run-LocalEngine.ps1 -Scenario play -TestControl -MaxBridgeRestores 5
node spikes/xmage/m26-recovery.mjs priority
node spikes/xmage/m26-recovery.mjs target
node spikes/xmage/m26-recovery.mjs sideboard
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/Test-XMageBridge.ps1 -WithServer
```

The recovery driver holds a native decision, abruptly terminates its owned bridge, verifies original ownership/new generation, checks zero replay and submits a fresh legal action. Sideboard recovery starts native Game 2. Vault unit checks independently reject wrong owner/key, tampering and expiration, without pretending those checks are gameplay recovery. Local evidence is under `.local/xmage-evidence/m26-recovery-*.json`.

Test-control `reload` is a validation-only convenience for an idle/finished/failed bridge: it gracefully replaces that bridge while retaining the supervisor-owned server. It refuses active matches. Production gameplay has no reload endpoint.

## Retained boundaries

API pairing, HttpOnly browser cookies, separate bridge bearer authentication, Host/Origin/body limits, strict decision context, hidden-information projection, single-attempt native invocations and owned process shutdown remain in force. `/api/xmage/diagnostics` exposes only bounded resource counters; `/api/xmage/sideboard` accepts a strict normalized table decision. Neither exposes native restoration credentials. Networking remains local-only. There is no public multiplayer, official MTGO connection or cross-user recovery service.

Raw native session notices and callback exception messages are not copied into bridge diagnostics: notices are generic and failures identify only the exception class. Native deck-validation callbacks retain their separately bounded/redacted user feedback. The Java boundary check includes a sentinel test for notice/error redaction.
