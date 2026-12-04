# M2.5 session reliability and recovery

This records M2.5's historical scope. [M2.6 session recovery](M26SessionRecovery.md) now implements protected immediate bridge restoration while the original engine survives; [the M2.6 soak](M26SoakTesting.md) records the subsequent endurance failure and verified recovery.

The alpha never automatically replays gameplay or match controls. Complete snapshots can recover a UI gap; an acknowledgment does not prove a game action resolved. Session ownership and decision generations are independent of animations and application navigation.

## Verified recovery boundaries

| Failure | Tested behavior | Alpha behavior |
| --- | --- | --- |
| Browser refresh | Same native game/player view after page reload; zero gameplay replay | Persist only the selected source preference; read the current full state and reopen SSE with the existing authenticated browser cookie |
| Temporary frontend outage / SSE loss | Actions disabled while disconnected; full view recovers without command replay | EventSource reconnect plus explicit full-snapshot synchronization; pending decisions retain engine authority |
| Lost gameplay HTTP receipt | Native action executed once; dropped response was not retried; later view recovered | Display uncertain outcome and require synchronization |
| .NET restart while Java/XMage survive | Old browser cookie rejected; explicit re-pair restored the same game and public bridge generation with zero gameplay replay | New backend binds the current authenticated bridge view; browser/API pairing is deliberately renewed |
| Java bridge interruption | Application reports unavailable and disables stale actions; mock still works | No automatic bridge restart/session restoration; restart explicitly into a new lobby |
| Preserved native-session disconnect | A replacement headless native client received the same game/player view and pending decision | Verified research primitive; not wired into application persistence |
| Abrupt native client-process death | Both owned sessions reconnected immediately to the same active game after their Java process was forcibly killed, with the server still alive | Verified research primitive; no production crash-restoration claim |
| Actual XMage server termination | Native disconnect invalidates state/actions; stale command rejected; mock remains available | Active match is lost. A new server/bridge creates a new session; no automatic recreation/replay |

Browser source preference stores only `mock`/`xmage`, not credentials or state. The existing per-launch API capability/HttpOnly cookie and distinct Java bridge capability remain separate. A changed bridge generation must be explicitly selected again; stale sessions/games cannot replace a current view. The final UI does not offer enabled old decisions while transport is unavailable.

## Native restoration research

The pinned server [Session.connectUserHandling](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Server/src/main/java/mage/server/Session.java) can reuse an existing native user after matching restoration credentials (and, under the anonymous configuration, same-host identification). It preserves tables, replaces the old session association and calls the user's `onReconnect`. [SessionImpl](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Common/src/main/java/mage/remote/SessionImpl.java) supports `setRestoreSessionId` before `connectStart`. `connectStop(false, true)` deliberately preserves tables; the callback listener uses the upstream `KEEP_MY_OLD_SESSION` behavior. Ordinary application shutdown intentionally uses `keep=false` and quits its owned match.

Two independent local probes use native Modern 60-Mountain decks, native player views and a held native decision:

- `RestoreChecks` preserves a session, connects a replacement and verifies identical game/player IDs plus an authorized view and pending decision.
- `CrashRestoreChecks` starts both peers in a separate owned Java process, captures their ephemeral restoration data through a private inherited pipe, forcibly kills that process and reconnects both peers immediately. It verifies identical game/player identities and pending decision, with zero gameplay replay. Secrets remain in the private pipe/memory; none are printed, passed in process arguments, returned to Angular or saved in tracked files.

Both probes passed against the pinned runtime. They establish immediate restoration while the same server/game still exists, not a durable outage window, guaranteed restoration after user expiry, or recovery from engine termination. Same-host anonymous restoration also underscores why native remoting remains a single-user local development boundary.

Application crash restoration is deliberately **not enabled**. It needs protected durable ownership of both native seats, rotation of native restore secrets, a new public bridge/decision generation, binding to existing table/game/player, recovery of an outstanding sideboard decision, and a durable policy for uncertain in-flight commands. Replaying an old command to reconstruct state would violate the application's integrity contract. The next milestone should build on these successful native probes rather than inventing a restore protocol or claiming restoration unsupported.

Run the native probes with the local server running and prepared runtime:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/Test-XMageBridge.ps1 -WithServer
```

No upstream Swing windows are created. `SessionImpl` uses its existing headless-compatible callback/remoting implementation; no desktop client replacement or engine modification was required.

## Lifetime, bounded storage and cleanup

Each bridge owns two native sessions, heartbeat tasks, one mutation executor and bounded HTTP/SSE resources. Native invokers are set to single-attempt; pings are not gameplay decisions. The supervisor uses Windows kill-on-close jobs, hidden child wrappers and explicit ownership metadata. A borrowed server is never killed. Normal exit quits matches, leaves chats, disconnects peers and stops executors. Hard bridge loss makes the API unavailable instead of returning an invented fresh state. The supervisor removes its generation's credential file when cleanup can run; abrupt supervisor death may leave a stale bootstrap file that the next authorized launch replaces.

The bridge retains 256 gameplay receipts, 128 match-control receipts, a 512-ID callback window per peer, eight capacity-one SSE subscriptions, and at most 1,000 log entries for the current alpha match. New match start clears the previous match log; truncation adds one explicit omission notice, so the projected log can contain 1,001 lines. Legacy fixtures retain their prior 80-entry behavior. .NET and Angular reject retired session/game views and preserve immutable snapshot ordering. Match-control confirmation has a 30-second deadline; gameplay decisions retain their 15-second deadline. Neither timeout causes a retry.

Native finished games are removed and native match cleanup runs at match end. XMage intentionally retains finished table metadata for lobby history; retention over hundreds of matches was not certified. Repeated ordinary matches and the 36-permanent game passed without restarting the application, followed by explicit native match termination and owned process shutdown checks. This does not establish absence of all server/history leaks.

## Measurements and scope

The checked-in [validation record](Validation/XMage-M25-2026-12-03.json) contains exact final-match decisions, results, durations, received-event counts and browser samples. Chrome automation uses real Angular controls. Browser rAF intervals and pointer-to-next-rAF measure scheduling feedback, not physical display/input latency or complete network/engine action latency. JS heap is sampled, not the browser's total memory. Full snapshots may be coalesced, and reconnect may repeat one current view; delivered event counts are not native callback counts.

Final samples span approximately **226–236 rAF FPS**, **4.30 ms p95 frame intervals**, **2.3–2.4 ms p95 pointer-to-next-rAF**, **29.1–35.9 MiB sampled peak JS heaps**, and **51–81 delivered state events/second**. The maximum frame interval was **178.6 ms**. The three ordinary final matches share one bridge generation; the extended 36-permanent run uses another. These automated durations compress player think time and do not substitute for a human-length match soak.

A separate stable-process sampling segment covered about 408 seconds and 35 observations across consecutive matches/idle periods. API private memory ranged **50.5–72.2 MiB** (first 72.2, last 56.7); Java bridge **1,567.5–1,611.4 MiB** (first 1,602.6, last 1,581.8); engine **1,364.9–1,434.6 MiB** (first 1,375.5, last 1,365.5). API threads fell 58→50, bridge 126→107, engine 87→73; handles fell 577→557, 978→928 and 778→723 respectively. The later restart samples are excluded from that comparison.

These native footprints are material: loading XMage's set registry/classes costs substantial memory in both JVMs. One post-match `jcmd GC.heap_info` sample showed bridge used heap about **65.3 MiB** with **259 MiB metaspace**, while the server used about **590.6 MiB heap** with **275.5 MiB metaspace**. Heap occupancy, committed/reserved Java memory and OS private bytes are different measurements. No forced-GC plateau or multi-hour leak-free claim is made. The bounded ranges and falling resource counts support this alpha's repeated-session behavior; a longer soak and profiling of the duplicated registry are recommended before packaging.

The long-game fixture builds 36 actual lands over 72 native turn numbers and retains/truncates its visible history. The computer match exercises larger mixed boards and repeated zone transitions. This is stronger than short fixtures, but does not cover hundreds of permanents, multi-hour play, sleep/resume, every uncommon decision or broad screen-reader behavior. There is no evidence supporting a production Canvas/Pixi migration here.
