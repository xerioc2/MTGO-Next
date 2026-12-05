# M2.7.1 endurance results

Status: **no M2.7.1 120-minute result yet; milestone incomplete**.

The first two short diagnostic runs are independently retained under `.local/xmage-evidence/m271-soak`. They completed seven games each in three complete matches. They are focused preflights, not a combined 120-minute run. The initial run lacked the HumanPlayer probes; the second validated those probes and exposed a diagnostic recipient-correlation issue corrected in the next build.

An extended attempt is permitted only after the final diagnostic build and focused regressions establish that another missing prompt can be localized. It must use a fresh unchanged server/bridge/API/client cohort, isolated application storage, the existing Angular DOM controls, no injected faults or automatic bridge restoration, and a clock starting with the first actual game decision. Record native query/delivery/drop/failure counters, resource trends, p95/p99 authoritative/DOM latency and final game/session state. The read-only collector must preserve a failure without repairing it.

The M2.6 85.73-minute failure and M2.7 54.85-minute failure remain independent historical evidence. They cannot contribute time or games to this milestone's uninterrupted result. If the cause remains unknown or the fresh soak fails, report M2.7.1 incomplete.
