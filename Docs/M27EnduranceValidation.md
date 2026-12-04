# M2.7 endurance validation

Status: the first required fresh run **failed after 3,291.148 seconds (54.85 minutes)**, from **2026-12-04 19:10:14 to 20:05:05 UTC**. It completed **16 certified games in seven matches and 1,871 accepted UI decisions**. The unfinished eighth match is excluded. Its directory is `.local/xmage-evidence/m27-soak/2026-12-04T19-10-07-037Z`. No 120-minute pass is claimed, and a subsequent run cannot add this duration to its result.

The browser waited 30 seconds for a command response after an activation that produced no frontend submission or native send. The watchdog classified `engine_waiting_for_explicit_player_input`: the same open priority ticket was normalized, published, received and rendered, with two enabled controls; the native thread was waiting for a human response. This is a browser activation failure, not evidence that the M2.6 mana callback disappeared again. A stream error/reconnect occurred in the same ten-second interval. A controlled browser disconnect between pointer-down and pointer-up reproduced a suppressed gesture with zero requests and an unchanged native ticket. This supports the failure class without proving the precise ordering of the original physical gesture.

The M2.7 harness now activates the actual Angular button in one browser task after checking the viewer/game/revision/decision and enabled controls. It observes whether `fetch` started synchronously. If no fetch started, it waits for usable controls; after a fetch starts it never activates again for that attempt, regardless of transport outcome. Normal product code and all server rules are unchanged. Measured latency for this method begins immediately before DOM activation, rather than at physical pointer-down; controls-wait time is recorded separately. The guarded-helper regression passed. Its separate short smoke then exposed an unforced native stall, so another required endurance attempt was deferred rather than silently retried.

## Independently preserved outcomes

| Run | Actual elapsed | Certified games / complete matches | Accepted UI commands | Result |
| --- | ---: | ---: | ---: | --- |
| Original harness smoke | 152 seconds | 5 / 2 | 551 | Passed short scope; excluded from endurance |
| First required M2.7 attempt | 3,291.148 seconds | 16 / 7 | 1,871 | Failed browser response wait; no next submission started |
| Guarded-activation startup preflight | 2.113 seconds | 0 / 0 | 0 | Bridge not yet ready; explicit readiness check added |
| Guarded-activation native smoke | 148.132 seconds | 2 / 1 | 486 | Failed native decision watchdog; unfinished second match excluded |

The last smoke had no injected fault, reload, generation change, recovery or uncertain-action replay. It waited through four ordinary SSE reconnects, then captured a missing fresh native priority callback before bridge reception. The engine thread was waiting inside `HumanPlayer.priority`; the last submitted command had only informational callbacks afterward. See [the causal timeline and unresolved boundary](M27DecisionDelivery.md). This is not a two-hour run or a successful smoke. A read-only collector regression on that same preserved game passed and sent zero gameplay commands.

The first required run had zero uncaught browser errors, unsupported prompts or definite command rejections; it nevertheless failed. It counted 99 EventSource errors/reconnects and three skipped intermediate submitted snapshots, all inspected with zero available actions. It reached a 20-permanent battlefield and the 1,001-line visible-log bound. API/bridge tracing reported zero writer errors. Frozen application artifacts and the public generation/process cohort remained unchanged. No observed warning/error signal establishes the native failure's exact root cause.

**No fresh 120-minute pass exists. M2.7 is partially complete.** The original missing mana callback remains unresolved, and the new priority reproduction prevents extended-play certification. The run's 54.85-minute wall time includes its response timeout and evidence collection; last accepted gameplay was at 20:04:31 UTC. Later diagnostic actions are outside that measurement. The original failed M2.6 85.73-minute attempt is retained in its own validation record and is never added to these durations.

The separate harness smoke completed 152 seconds, five real games/two matches and 551 UI decisions. It verified the harness and is excluded from the required run. Fresh native processes were launched afterward. The runtime source is checkpointed at `993467f1015dd46a3d7e98a7f1e77f6b4d09d4d5`; API and production-client artifact hashes are recorded locally before measurement. Test controls and automatic bridge recovery are disabled. The actual connected engine reports `1.4.63-V2 (build: 2026-11-17 17:59)`.

The existing browser soak harness is extended rather than replaced. `--label=m27 --churn=false` disables intentional browser offline/reload exercises, binds one public native generation and starts the measurement clock at the first authoritative game decision. A generation change, unknown/disconnected decision, unsupported prompt, uncaught browser error or unresolved progress timeout fails the run. No automatic recovery or uncertain-action replay is performed. Complete native match results supply certified game counts; partial matches are excluded.

Use isolated application storage and a fixed Angular production build. Keep the API, bridge and server process cohort unchanged throughout the required run. Native session-recovery regressions run separately. Networking remains loopback-only and the production DOM renderer is retained.

```powershell
# After native decision regressions and production build, with isolated API/client running:
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/Run-LocalEngine.ps1 -Scenario play -DisableBridgeRecovery -TraceDirectory C:/Users/xerio/mtgo2.0/.local/xmage-evidence/m27-trace
node spikes/xmage/m26-soak.mjs --label=m27 --seconds=7200 --games=20 --delay=1500 --decks=red --opponent=computer --churn=false
```

The harness writes the current run directory to `.local/xmage-evidence/m27-soak-current.json`. Sample that directory with `scripts/Measure-M26.ps1`, using at least 7,800 seconds for match-boundary completion and post-run observations. The native shuffle seed is explicitly recorded as unavailable through the verified interface. Selected saved deck IDs/revisions, native match/game IDs, results, decisions, wait time, reconnect/error counts, revision gaps and browser/DOM latency are retained. Decision tracing is metadata-only and bounded; snapshots crossing the application boundary remain viewer-filtered.

On failure, `m27-watchdog.mjs` preserves a separate classification, bounded trace tails, screenshot and sanitized owned JVM stacks. It never clicks, submits, passes or invokes session recovery. The measurement ends at the failure and cannot be joined to a later run. A recovered game is additional recovery evidence, not uninterrupted endurance.

Expected full-snapshot coalescing and routine stream reconnection are counted separately from a missing decision. A successful certificate requires at least 7,200 actual measured seconds, multiple complete matches, no unresolved stall, no uncaught browser error and unchanged process/public-generation identity. The report generator enforces these checks; this attempt fails them. [Memory and latency analysis](M27MemoryProfile.md) describes the finite failed window.

An observed gap from revision 2,979 to 2,981 was inspected during the run. The omitted revision 2,980 retained the already-submitted ticket with zero available actions; revision 2,981 opened and delivered the next native ticket. Metadata for this specific coalesced intermediate snapshot is preserved in `.local/xmage-evidence/m27-revision-observation.json`. This observation does not classify future gaps. The API intentionally expires each SSE request after 30 seconds to revalidate authorization on reconnect, so EventSource error/reconnect counters include that existing behavior.

## Repeatable analysis and remaining work

The immutable required-run pointer is `.local/xmage-evidence/m27-first-required-run.json`; its trace files are archived in `m27-first-required-trace`. The failed native smoke is `.local/xmage-evidence/m27-soak/2026-12-04T20-18-17-076Z`, with a separate `m27-native-stall.json` correlation report. Both retain screenshots and sanitized thread stacks. Raw local capability/recovery files are excluded. The tracked aggregate is [XMage-M27-2026-12-04.json](Validation/XMage-M27-2026-12-04.json).

Frozen artifact hashes were verified after the required run and before post-run builds; that contemporaneous result is retained in `m27-failed-report.json`. Later .NET rebuild hashes differ and are recorded separately in `postRunChecks`; they do not overwrite the measured cohort's verification. The Angular bundle hash remained the same. All normal application services are restored with the original deck/library paths, tracing off, a fresh mock frame and an idle managed-recovery XMage lobby. API pairing/security checks and six owned loopback listeners passed again. Test-control POSTs return 404 in normal mode. No code was pushed.

```powershell
node scripts/Summarize-M26.mjs .local/xmage-evidence/m27-soak/2026-12-04T19-10-07-037Z --out=.local/xmage-evidence/m27-analysis-failed.json
node scripts/Summarize-M27.mjs --analysis=.local/xmage-evidence/m27-analysis-failed.json --trace-root=.local/xmage-evidence/m27-first-required-trace
```

Passing regressions include 74 backend tests, 45 frontend tests, 11 Java/native check programs, all 12 M2.4 browser scenarios, M2.5's nine games/four matches/803 UI decisions plus 36-permanent/deck/security coverage, and M2.6 priority/target/sideboard/mana restoration, lost recovery acknowledgment, offline transitions, actual engine loss, modal and phyrexian/search scenarios. These are separate from endurance outcomes. Test controls are authenticated and absent in normal mode. No acceptance assertion was removed to disguise either failed run.

The next step is isolated upstream query/queue/SDK-arrival observability and an evidence-supported correction, then the same native regressions and a genuinely new 120-minute test. The [human package](M27HumanPlaytest.md) is prepared but unperformed; no production renderer migration or unrelated feature expansion was undertaken.
