# M2.6 real-engine soak testing

The harness drives actual Angular controls through the authenticated .NET API and Java bridge to the pinned local XMage server. It only selects explicitly offered IDs/amounts and waits for a different native decision. Match outcomes and game counts come from the native match lifecycle, never from scripted result transitions or mock replay.

## Executed long run and interruption

The two-hour attempt ran from **14:48:54 to 16:14:37 UTC on December 4, 2026: 5,143.586 seconds (85.73 minutes)**. It completed **25 games in nine best-of-three matches**, with **2,902 Angular gameplay submissions**, five temporary offline recoveries and one browser reload. The incomplete tenth match is excluded from completed-match/game totals. All completed outcomes were native wins/losses; this run used the red deck against XMage's computer.

**The continuous two-hour target was not achieved.** In the tenth match, a Goblin Piker mana interaction stopped producing a new client decision. The bridge timed out, disabled the consumed ticket and did not retry. The server thread was waiting in `HumanPlayer.playManaHandling`. Native restoration later returned the same game/table/player with **Pay `{1}`**, whereas the earlier prompt was Pay `{1}{R}`: the red payment had actually executed. Replaying it would have been wrong. A fresh UI response to the recovered native decision worked. The exact missing callback/delivery cause remains unresolved; the installed SDK already contains the upstream synchronized callback-list fix inspected during diagnosis.

This is a failed endurance target with useful completed gameplay and recovery evidence. It is not an uninterrupted two-hour pass or competitive reliability certification. M2.6 now offers an explicit, owner/context-bound **Recover session** control for an unknown decision when a managed supervisor and protected recovery record are available. The control preserves native sessions, restarts only the bridge, obtains new decisions and never replays the old command. An unfinished cast can be cancelled by upstream reconnection. The UI control and failure injection regression are documented in the recovery report.

## Measured results

The run collected **533 browser/runtime observations** and **303 OS/JVM samples per process**. The API, bridge and engine each retained one process ID throughout this measured window. Post-failure recovery/restarts are excluded from those cohorts. Maximum observed battlefield: **19 permanents**. Maximum displayed retained log: **1,001 lines**, including the truncation notice. The independent M2.5 stress regression covers the denser 36-permanent case.

| Measurement | Observed result |
| --- | --- |
| Input to next authoritative decision/update | 2,901 matched samples; median **25.6 ms**, p95 **64.8 ms**, p99 **115.5 ms**, max **3,094.2 ms** |
| Unmatched/expired input timing | **1**, corresponding to the stalled submission; not silently counted as success |
| SSE receipt to displayed DOM frame | 13,380 samples; median **3.3 ms**, p95 **5.6 ms**, p99 **6.9 ms**, max **48.3 ms** |
| rAF scheduling | Weighted **239.6 FPS**; median interval-p95 **4.3 ms**; worst single interval **429.8 ms** |
| Browser JS heap (CDP) | **4.56–9.61 MiB**, last **7.51 MiB**; documents settled to one, listeners ended below their initial count |
| Bridge subscription count | Usually **1**, maximum **2**, including the separate agent review; zero after browser teardown |
| State/response queue depth | Sampled maxima **0 / 0**; pending submissions at most **1** |
| Gameplay receipt cache / retained log | Reached and stayed within **256 / 1,000** respectively |
| Definite rejected submissions / uncaught page errors | **0 / 0**; the separate uncertain-progress failure still failed the run |

| Process | Private MiB: first → last | Private MiB range | Used Java heap MiB range |
| --- | --- | --- | --- |
| .NET API | 55.12 → 60.29 | 52.73–72.46 | Not a JVM; managed samples 5.67–23.66 MiB |
| Java bridge | 762.34 → 765.02 | 672.66–1,672.67 | 40.25–717.29; last 56.41 |
| XMage engine | 1,048.05 → 951.39 | 951.39–1,054.45 | 141.01–410.34; last 264.69 |

The bridge's adaptive committed heap creates a material temporary OS footprint. Its collected low points returned rather than rising each match. Engine heap low points remained approximately 141–154 MiB in complete ten-minute buckets. Metaspace stayed near 259–261 MiB for the bridge and 276 MiB for the engine. No sustained heap/resource leak was established in this finite window; this does not explain away the callback stall or certify longer sessions.

Bridge OS handles/threads fell **997→881 / 126→84**; engine **817→744 / 93→71**. Established connections ended **API 6, bridge 6, engine 4**. `jstat` deltas recorded 74 young/50 concurrent collections for the bridge and 176 young/78 concurrent for the engine, with no full collections and approximately 0.32/0.61 seconds total recorded collection time. .NET reported 1,645/933/865 generation 0/1/2 collections. No forced GC was used. Browser GC was not separately traced.

These are local Chrome measurements at 1600×1050 on the development workstation, with placeholder artwork and deliberate client churn. Layout/style/task counters and before/after match samples are retained in the validation JSON. They are not low-end-device, image-cache, input-to-photon or complete-browser-memory measurements. Unit/security checks and one independent mock smoke ran alongside portions of the workload.

After this measured window, the original sampler encountered a JVM-attachment error during later process-fault regressions. This did not remove any of the 303 in-window observations. The repeatable sampler now records heap/GC sample availability and continues if a process exits between listener discovery and JVM attachment; missing measurements remain absent rather than being counted as zero.

## Repeatable setup

Prepare the pinned runtime and use isolated application storage, the existing built Angular client and an owned playable engine. Keep the production client build fixed during measurement; hot reload and dependency optimizer overlays would invalidate a continuous-session observation.

```powershell
dotnet run --project src/MtgoNext.Host -- --DeckPath C:/Users/xerio/mtgo2.0/.local/smoke/m26-deck.json --LibraryPath C:/Users/xerio/mtgo2.0/.local/smoke/m26-library.sqlite
# Build once in src/frontend with npm.cmd run build, then from the repository root:
node scripts/Serve-ValidationClient.mjs
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/Run-LocalEngine.ps1 -Scenario play -TestControl
node spikes/xmage/m26-soak.mjs --seconds=7200 --games=20 --delay=1500 --decks=red --opponent=computer
```

The test-only static server listens on loopback port 4200 and proxies only `/api` to the fixed loopback API, retaining pairing/authentication/Origin checks. It does not serve repository or private files. Use it instead of the development server for this test; both cannot own port 4200.

The driver records its current output directory in `.local/xmage-evidence/m26-soak-current.json`. In another terminal sample OS/JVM resources into that run:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/Measure-M26.ps1 -OutputPath C:/Users/xerio/mtgo2.0/.local/xmage-evidence/m26-soak/RUN/process.ndjson -Seconds 7500 -IntervalSeconds 15
```

The harness requires both the minimum duration and minimum game count, finishing at a native match boundary. It deliberately inserts temporary browser offline periods, repeated full synchronizations, and reloads between matches. It checks zero automatic gameplay replay, no opponent hand identities, no unsupported actionable decisions, no uncaught page errors, and unchanged saved deck contents/revisions. `--finish-existing=true` explicitly leaves a leftover isolated test match before starting; those abandoned games are not included as successful completed matches.

For the validated red/computer baseline use `--decks=red --delay=1500`; mixed decks are optional experiments subject to the decision limitations. After a run, `node scripts/Summarize-M26.mjs RUN --out=REPORT.json` computes observed percentiles, per-process ranges/ten-minute buckets, GC deltas, layout/style/task counter deltas and before/after match samples. It does not extrapolate missing measurements. Browser reloads reset the JavaScript realm and are explicitly counted; this is continuous engine/application gameplay with deliberate client churn.

Process samples are restricted to the actual start/finish timestamps. The following 70 seconds are reported separately for the same process IDs only. Later fixture restarts cannot be mistaken for the continuous run or its idle baseline, even if the OS sampler is still recording. Post-browser diagnostics also verify subscription/command cleanup before the owned soak processes are stopped.

Local `commands.ndjson`, `matches.ndjson`, `metrics.ndjson` and `summary.json` retain exact timestamps, native game IDs, accepted choices and sanitized counters. Failures capture a screenshot. No native restoration secrets or bearer capabilities are written into this evidence. Synthetic cards/results are not used.

## Measurement definitions

| Metric | Measurement / limits |
| --- | --- |
| .NET | Managed heap and collection counts from `GC`, plus process private/working bytes, handles and threads |
| Bridge Java | Used/committed heap, GC count/time and live threads from management beans; OS footprint and `jcmd` heap/metaspace samples |
| Engine Java | OS footprint, `jcmd GC.heap_info`, and `jstat -gcutil` collection counts/time; no forced GC |
| Browser | CDP JS used/total heap, document/node/listener counts and task/layout/style durations; these do not include all native/GPU process memory |
| Connections/subscriptions | OS established/total TCP counts for API/bridge/engine; actual .NET/bridge SSE subscription counts |
| Queues and retained work | Bridge pending commands, bounded response queue, capacity-one state queue, receipts/receipt text and retained log counts |
| Input to authoritative update | Trusted pointer/native command submission correlated by command UUID to a later SSE containing that submission and a fresh native decision or terminal/sideboard state; unmatched/expired samples are reported |
| Angular rendering | First animation frame where the DOM displays the delivered session/sequence, from SSE receipt; coalesced snapshots can satisfy this with a newer sequence. CDP layout/style/task deltas and rAF frame intervals accompany it |

Timing measurements are browser/OS scheduling observations, not input-to-photon latency or the exact time the engine completed an action. Initial receipt data is not treated as a final rules result. Native engine acceptance remains unconfirmed until an authoritative callback/view. The simple automated strategy is not a competitive player benchmark.

## Resource bounds and analysis

The Java mutation executor now has a 128-item queue instead of an unbounded queue. State subscriptions retain one latest snapshot each, with at most eight bridge subscribers. One-second SSE heartbeats release disconnected subscription slots promptly. Gameplay receipts remain 256, match receipts 128, callback deduplication 512 IDs per peer, and the playable log retains 1,000 entries plus an omission notice. Metrics explicitly record these capacities so a growing process footprint cannot be explained away by a single post-startup sample.

Compare warmed, post-match observations and collection low points across the continuous run. Class loading/metaspace, committed heap, sampled occupancy and OS private bytes are different quantities. Rising occupancy between collections is not by itself a leak. Finished-table history in upstream XMage and duplicated card registries remain potential long-lived native costs; do not claim unbounded-duration stability from this finite run.

The inspected [`GamesRoomImpl`](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Server/src/main/java/mage/server/game/GamesRoomImpl.java) retains at most 25 finished lobby tables and removes older controllers/tables during its lobby update. `javap -private -constants` confirmed `MAX_FINISHED_TABLES = 25` in the installed server jar as well. [`TableController.matchEnd`](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Server/src/main/java/mage/server/TableController.java) invokes native match cleanup. These are bounded retention mechanisms, not proof that every native reference or allocation is released. No upstream source was imported or modified.

Executed counts, duration, distributions and remaining limitations are recorded with [the M2.6 validation evidence](Validation/XMage-M26-2026-12-04.json). Unfinished/failed preflights are retained locally and excluded from completed-soak totals.

The complete bounded reliability regression is `powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/Test-M26.ps1`. It owns its processes, runs all ten Java/native checks, checks real bridge recovery at priority/target/sideboard, rejects stale/fractional sideboard contexts, verifies refusal of active test reload, exercises game transition and native match termination during browser offline, and verifies recovery when its committed HTTP acknowledgment is deliberately lost. It also runs the requested soak and tests owned engine loss. Modal and phyrexian/search fixtures follow in independent native games. `-SkipSoak` repeats the fault/decision/security checks without another two-hour run. `-UseExistingServer` leaves a borrowed server running and deliberately skips the owned-server destruction case. Run these only against isolated validation storage with no existing bridge.
