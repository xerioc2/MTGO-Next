# M2.7.1 endurance results

Status: **the first required uninterrupted run passed all independent acceptance checks** for the reproduced native callback-loss mechanism. Historical individual-failure attribution and the scope limits below remain explicit.

From **2026-12-05 00:56:14.487 to 02:59:56.567 UTC** (December 4, 18:56:14.487-20:59:56.567 Central), the driver completed **7,422.080 continuous seconds: 2 hours, 3 minutes, 42.080 seconds**. It finished the current match after crossing the unchanged 7,200-second threshold. There was no manual repair, native restoration, injected fault, browser reload, unsupported prompt, failed/rejected submission or uncertain-action replay.

| Result | Measured value |
| --- | --- |
| Complete games / matches | **41 / 17**, with 41 distinct certified native game IDs |
| Explicit accepted decisions / gameplay POSTs | **4,325 / 4,325**, zero rejected or unaccounted POSTs |
| Frozen cohort | All **286** source/artifact hashes, four service identities and public generation unchanged |
| Final match / session / decision | Finished / connected / completed, zero offered actions |
| Final native human / mana waits | Zero / zero, independently read from sanitized JVM stacks |
| Native query events / human preparations | **9,793 / 4,301**; query events include other native event recipients |
| Stored human responses | **4,301**; the other **24** browser submissions are native table-sideboard responses |
| Native answer wakeups | **4,301**, plus **9** separately labeled asynchronous-command wakeups |
| Callbacks constructed / queued / removed | **21,503 / 21,503 / 21,503** |
| Send attempts / handoffs / returns | **21,503 / 21,503 / 21,503** |
| SDK received / dispatched / bridge entries | **21,503 / 21,503 / 21,503** |
| Important callbacks | **4,506**, exact queued/received equality across all eleven observed important methods |
| Callback drops / native view supersessions / lock contentions | **0 / 0 / 0** |
| Failed sends / SDK exceptions or abandoned callbacks / filter rejections | **0 / 0 / 0** |
| Native omissions/errors / Java/.NET trace errors / browser trace overflow | **0 / 0 / 0** |

Native totals are **fresh process-lifetime counters**, including bootstrap and terminal callbacks, rather than an estimated measurement-window subset. Native `pendingQueries` is a bounded recent-context cache, not an active-wait gauge. The [all-important-method audit](Validation/XMage-M271-Audit-2026-12-04.json) includes startup, game-end and sideboard as well as priority, mana, question, targets and multi-amount decisions. Ability/choice/single-amount variants were exercised by focused regressions; their zero counts in this red-deck soak do not certify their endurance coverage.

The browser recorded **225** EventSource error/reconnect cycles, consistent with the bounded SSE lifetime, and **47** skipped full-snapshot revisions during coalescing. These are read-only stream replacements, with no native disconnect, lost blocking callback, offline recovery, reload or command replay. Every accepted submission has a correlated authoritative-update latency sample. [Independent certificate](Validation/XMage-M271-2026-12-04.json), [focused regressions](M271RegressionValidation.md), [actual query timeline](Validation/XMage-M271-DeliveryTimeline-2026-12-04.json) and [root-cause evidence](M271RootCauseEvidence.md) preserve distinct claims.

## Latency and resources

| Measurement | Samples | p50 | p95 | p99 | Maximum |
| --- | --- | --- | --- | --- | --- |
| Input to authoritative viewer update | 4,325 | 27.1 ms | **65.3 ms** | **98.4 ms** | 3,063.7 ms |
| SSE receipt to matching DOM frame | 23,560 | 3.0 ms | **5.1 ms** | **5.9 ms** | 15.2 ms |

Input latency starts at actual button activation, excluding the configured 1,500 ms pacing delay, and includes engine continuation. It is not a measurement solely of network or rendering time. The diagnostic configuration includes bounded native/Java/.NET/browser tracing. There were **776** valid browser/runtime observations, zero metric errors and zero uncorrelated commands. The lifecycle-based presentation marker can be delayed; DOM latency instead uses the independent animation-frame observer described in the timeline report.

There were **439** in-window observations for each unchanged service process, plus four observations in the following 70-second window. JVM heap measurements did not request a garbage collection. Private memory includes committed JVM/native resources and must not be treated as live Java heap.

| Process | Private MiB first to last (peak) | Sampled JVM heap-used range | Handles first to last | Threads first to last |
| --- | --- | --- | --- | --- |
| .NET API | 54.7 to 62.1 (70.5) | Not a JVM; managed memory measured separately | 573 to 568 | 52 to 52 |
| Java bridge | 615.1 to 704.7 (704.8) | 44.4-149.5 MiB | 960 to 866 | 121 to 87 |
| XMage server | 1355.5 to 1270.2 (1454.3) | 169.3-703.8 MiB | 844 to 752 | 104 to 74 |

The bridge warmed from about 615 MiB to 702 MiB by forty minutes and ended around 705 MiB. Server private memory peaked near 1,454 MiB and ended near 1,270 MiB. Sampled GC deltas were 338 young/10 concurrent/zero full collections for the bridge and 146 young/two concurrent/zero full for the server. These observations show no continuing runaway trend in this interval; they are not a proof that all retained history or longer sessions are bounded.

.NET managed memory was 9.8 to 12.0 MiB (peak 28.5). Browser JavaScript heap was 6.4 to 7.1 MiB (peak 9.9), with 481-3,499 DOM nodes and no remaining pending client command. Whole-browser RSS was not collected. Automated animation-frame sampling is not human visual/usability testing.

## Interpretation and retained limits

This run validates the corrected local bridge for the stated Modern red/native-computer scenario. It does not certify all cards, controller/visibility combinations, unsupported decisions, hostile-peer serialization safety, engine-restart persistence, indefinite resource behavior or competitive human usability. The exact distribution Git commit remains unverified; archive and all 86 jar hashes, inspected source commit and critical-member equivalence are recorded separately.

The first two short diagnostic pilots remain independently retained and excluded from this duration. They completed seven games each; the first lacked the HumanPlayer probes and the second exposed a recipient-correlation issue fixed before this cohort. The M2.6 85.73-minute and M2.7 54.85-minute failures were not combined with this result. The reproduced stream-lifetime quota is a known callback-loss cause; missing historical filter metrics prevent attribution of every older individual stall.

The normal saved-library API, Angular development client and fresh idle native lobby were restored after measurement with test controls and detailed tracing off. Secure-paired read-only checks passed three saved starters, mock snapshot 1 and zero gameplay POSTs. No M2.8, public multiplayer, packaging, renderer migration, push or publication was started.

## Required attempt configuration

The first required attempt began at **2026-12-05 00:56:14.487 UTC**, December 4 at 18:56:14.487 Central. Source checkpoint `d63a9e8`, native diagnostic build `1f05a1763f97b44ac612`, public generation `10c54058-3a18-42bb-9e99-c6cae0c4c5b4`. Its immutable run pointer is `.local/xmage-evidence/m271-required-run.json`; neither failed pilots nor another selected run may replace that attempt's result.

The client uses production Angular DOM assets, the Release .NET backend, new isolated deck/library paths, one owned server/bridge pair and the saved Modern red starter against XMage's computer. Requested duration is 7,200 seconds, minimum 20 completed games, explicit UI action pacing 1,500 ms, no injected faults/churn/reloads and automatic bridge restoration disabled. Native shuffling has no verified seed-setting contract; the seed is recorded as unavailable rather than invented. The clock begins with the first actual engine decision and continues until the current match finishes after the duration threshold.

The environment is Windows 11 build 26320, Ryzen 9 9950X (32 logical processors), approximately 126 GiB physical RAM, Oracle HotSpot Java/javac 21.0.11, .NET SDK 10.0.302, Angular core 21.2.27, Node 24.15.0 and automated Chrome 158.0.8127.89. No browser refresh, forced garbage collection or human gameplay is part of this run. The safe local environment record excludes hostname, account details and credentials.

`M271-Cohort.mjs capture` hashes 286 runtime/source files, verifies all 86 original jars, records exact process identities and asserts an owned idle native lobby with test controls disabled. Verification after the run must retain the same processes, artifacts and public generation. The read-only process sampler records private/working-set/heap/metaspace/handle/thread/connection/GC observations with a 15-second pause between collections; actual intervals include collection time and retain their timestamps. The browser records actual command-to-authoritative-update and animation-frame-based SSE-to-DOM samples; configured pacing is outside the input latency interval. Whole-browser process RSS is not measured by the CDP JavaScript-heap readings.

```powershell
node scripts/M271-Cohort.mjs capture
# With a fresh owned native stack, shared bounded trace directory and isolated API storage:
node spikes/xmage/m26-soak.mjs --label=m271 --seconds=7200 --games=20 --delay=1500 --decks=red --opponent=computer --churn=false --trace-root=C:/Users/xerio/mtgo2.0/.local/xmage-evidence/NEW-RUN-TRACE
# Independently sample this driver's run directory with scripts/Measure-M26.ps1.
node scripts/M271-Cohort.mjs verify
# Summarize-M26.mjs reads that exact run; Summarize-M271.mjs independently checks its acceptance evidence.
```

Native counts above are labeled as **fresh process lifetime**, including bootstrap and terminal callbacks. Native `pendingQueries` is a bounded recent-context cache, not a count of active engine waits. Replaceable-view coalescing and planned 30-second SSE reconnects are distinct from missing blocking decisions. Any unresolved stall, action replay, changed cohort, rejected deserialization, callback drop or diagnostic loss disqualifies a clean result.
