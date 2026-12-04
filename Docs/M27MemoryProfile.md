# M2.7 memory profile

Status: measurement setup complete; new endurance measurements are pending.

The M2.6 bridge peak was **1,672.67 MiB process private memory**. Its sampled committed Java heap reached **1,152 MiB**, while maximum used heap was **717.29 MiB** and metaspace remained approximately **259–261 MiB**. At the last sample, committed heap was **272 MiB**, used heap **56.41 MiB** and process private memory **765.02 MiB**. These are different quantities. The large adaptive committed heap accounts for a material part of the private-memory peak; this is not evidence that 1.67 GiB of game objects remained reachable. It is also not a complete explanation of all native/JIT/thread/allocator memory.

M2.7 retains OS private/working bytes, handles, threads and TCP observations; management-bean/jcmd used and committed heaps; jstat collections/times; API managed memory/collection counts/subscriptions; bounded queues/caches; and browser CDP heap/document/listener/render counters. Optional JVM GC notifications record actual G1 heap usage before/after collection and duration. Young collection durations and old concurrent-cycle durations are labeled separately; old-cycle duration is not an individual stop-the-world pause.

Post-young-GC occupancy is not a full retained-object graph. Browser JS heap excludes native/GPU memory. Heap committed to a JVM, heap occupied by objects, allocation volume and OS private bytes must not be equated. No heap dump, environment/system-property dump or hidden-card class histogram is exported. There is no forced-GC step during the measured gameplay workload.

Diagnostic observers are themselves bounded: journals rotate, browser rows are drained, JVM listeners retain numeric observations only, and SSE tracing skips card/log/choice data without constructing another full JSON object graph. New measurements will be compared with the M2.6 baseline with the observer-overhead difference stated explicitly. No leak-free or indefinite-stability claim follows solely from a finite successful run.
