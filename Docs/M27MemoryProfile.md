# M2.7 memory profile

Status: measurements analyzed for the **failed 54.85-minute M2.7 attempt**. The two-hour target was not achieved. The later 148-second native-stall reproduction is separate and has no OS sampler; its data is not combined with this profile.

The M2.6 bridge peak was **1,672.67 MiB process private memory**. Its sampled committed Java heap reached **1,152 MiB**, while maximum used heap was **717.29 MiB** and metaspace remained approximately **259–261 MiB**. At the last sample, committed heap was **272 MiB**, used heap **56.41 MiB** and process private memory **765.02 MiB**. These are different quantities. The large adaptive committed heap accounts for a material part of the private-memory peak; this is not evidence that 1.67 GiB of game objects remained reachable. It is also not a complete explanation of all native/JIT/thread/allocator memory.

M2.7 retains OS private/working bytes, handles, threads and TCP observations; management-bean/jcmd used and committed heaps; jstat collections/times; API managed memory/collection counts/subscriptions; bounded queues/caches; and browser CDP heap/document/listener/render counters. Optional JVM GC notifications record actual G1 heap usage before/after collection and duration. Young collection durations and old concurrent-cycle durations are labeled separately; old-cycle duration is not an individual stop-the-world pause.

Post-young-GC occupancy is not a full retained-object graph. Browser JS heap excludes native/GPU memory. Heap committed to a JVM, heap occupied by objects, allocation volume and OS private bytes must not be equated. No heap dump, environment/system-property dump or hidden-card class histogram is exported. There is no forced-GC step during the measured gameplay workload.

Diagnostic observers are themselves bounded: journals rotate, browser rows are drained, JVM listeners retain numeric observations only, and SSE tracing skips card/log/choice data without constructing another full JSON object graph. The comparison with M2.6 below states the different observer and process history. No leak-free or indefinite-stability claim follows from these finite measurements.

## Executed window and peaks

The measurement window is **19:10:14.037–20:05:05.185 UTC, December 4, 2026**. Analysis includes 343 browser/API observations and 200 OS/JVM samples per role, with one PID each for API, bridge and engine. The sampler sleeps 15 seconds between iterations; JVM attachment adds time, and actual timestamps are retained. Bootstrap samples outside this window are excluded. Tracing and read-only analysis ran on the same machine, so their overhead is included. No forced collection was requested.

All memory below is **MiB (1,048,576 bytes)**. First/last values describe samples, not reachable-object sizes.

| Process private memory, OS samples | First | Peak | Last |
| --- | ---: | ---: | ---: |
| .NET API | 58.25 | 68.90 | 56.72 |
| Java bridge | 621.73 | 711.04 | 711.04 |
| XMage server | 1,376.86 | 1,442.04 | 1,441.94 |

The faster API self-sampling observed a **72.43 MiB** private-memory peak and **25.92 MiB** managed-memory peak. Different sampling cadence explains why that observed peak exceeds the OS table; neither cadence guarantees the absolute transient maximum.

| JVM quantity | Bridge first / peak / last | Server first / peak / last |
| --- | --- | --- |
| Occupied heap | 77.39 / 150.05 / 56.62 | 547.72 / 719.64 / 427.49 |
| Committed heap | 160 / 192 / 192 | 847 / 847 / 847 |
| Used metaspace | 259.39 / 261.12 / 261.12 | 272.80 / 277.10 / 277.10 |

Browser CDP used JS heap ranged **5.21–8.32 MiB**, ending at **6.83 MiB**. Nodes ranged 742–3,282 and ended at 2,012; listeners ranged 80–503 and ended at 143. One document remained after initial bootstrap collection. Browser native/GPU memory was not measured by these heap counters.

## GC, match boundaries and resource trend

The bridge recorded **142 young collections**, with duration p95 **3 ms**, maximum **4 ms**, and four old-generation notifications with maximum reported duration 4 ms. Server young collections numbered **61**, p95/max **3 ms**, with no old-generation collection recorded inside the window. Neither JVM reported a full GC in the sampled jstat deltas. The bridge/server jstat accumulated GC-time deltas were **0.285 / 0.120 seconds**. These counters and rounded management notifications are distinct instruments; old-generation notification duration is not asserted to be an individual stop-the-world pause. Individual .NET/browser GC pauses were not collected; .NET generation counts are retained in the JSON report.

Bridge post-young-GC occupancy ranged **38.03–74.27 MiB**, ending at **54.43 MiB**. Ten-minute median occupancy rose early, then fell: approximately **44.60, 57.17, 67.45, 53.90, 66.62 and 51.93 MiB**. Server post-young-GC occupancy stayed around **216–223 MiB**, ending at **217.66 MiB**. That is incompatible with simply treating the private-memory peak as retained game objects. It does not identify every retained reference or exclude slower native growth.

The seven post-match bridge samples were approximately **61.17, 72.72, 62.28, 68.19, 99.18, 94.89 and 106.20 MiB** occupied heap. They were not synchronized to GC. The later 54.43 MiB post-GC sample shows why raw post-match samples cannot establish a retained-state slope by themselves. Bridge private memory increased about 89 MiB during warmup and approached 711 MiB near the end; metaspace changed less than 2 MiB and committed heap grew 32 MiB. Remaining private-memory components were not fully attributed, so no confirmed leak fix is claimed.

OS threads declined **121→86** for the bridge and **103→73** for the server; API threads stayed within 49–53. Handles declined **950→852** and **837→746** respectively. Established connections stayed within **6–8 bridge, 4–5 server and 4–7 API**. API and bridge stream subscriptions never exceeded one in these samples. Bridge snapshot and command queues sampled at zero, pending commands/entered callback handlers peaked at one, receipts stayed within 256, and retained log within 1,000 lines (the visible omission marker can make 1,001). Native server/SDK queue depth is **unobserved**, not assumed zero.

Four same-cohort samples in the 70 seconds after the driver stopped show bridge private memory near **710.66 MiB** and occupied heap near **61.75 MiB** at the last sample. The browser had closed, but the native match still awaited input. This is **post-failure idle**, not completed-match disposal or a forced-GC retained baseline.

The previous 1,672.67 MiB bridge peak did not recur in this shorter, fresh-process workload. Its much larger committed heap explains part of the difference; process history, workload timing and new observers also differ. M2.7 does not prove that the old peak is fixed, that memory is leak-free, or that two-hour stability was achieved. Preserve the counters and investigate any reproducible post-GC/native growth after the decision-delivery blocker is understood.

Executed input-to-authoritative-update latency was **52.9 ms p95 / 96.6 ms p99** over 1,871 correlated commands. SSE-to-DOM latency was **4.8 ms p95 / 5.4 ms p99** over 8,869 observations. These values exclude the harness's intentional 1.5-second thinking delay. The later guarded-activation harness additionally records pre-activation controls-wait time; its measurements must not be relabeled as physical pointer latency or combined with this failed run.
