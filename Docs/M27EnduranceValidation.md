# M2.7 endurance validation

Status: the required fresh 120-minute run has not yet started. Do not treat diagnostic preflights or the failed M2.6 run as this acceptance result.

The existing browser soak harness is extended rather than replaced. `--label=m27 --churn=false` disables intentional browser offline/reload exercises, binds one public native generation and starts the measurement clock at the first authoritative game decision. A generation change, unknown/disconnected decision, unsupported prompt, uncaught browser error or unresolved progress timeout fails the run. No automatic recovery or uncertain-action replay is performed. Complete native match results supply certified game counts; partial matches are excluded.

Use isolated application storage and a fixed Angular production build. Keep the API, bridge and server process cohort unchanged throughout the required run. Native session-recovery regressions run separately. Networking remains loopback-only and the production DOM renderer is retained.

```powershell
# After native decision regressions and production build, with isolated API/client running:
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/Run-LocalEngine.ps1 -Scenario play -DisableBridgeRecovery -TraceDirectory C:/Users/xerio/mtgo2.0/.local/xmage-evidence/m27-trace
node spikes/xmage/m26-soak.mjs --label=m27 --seconds=7200 --games=20 --delay=1500 --decks=red --opponent=computer --churn=false
```

The harness writes the current run directory to `.local/xmage-evidence/m27-soak-current.json`. Sample that directory with `scripts/Measure-M26.ps1`, using at least 7,800 seconds for match-boundary completion and post-run observations. The native shuffle seed is explicitly recorded as unavailable through the verified interface. Selected saved deck IDs/revisions, native match/game IDs, results, decisions, wait time, reconnect/error counts, revision gaps and browser/DOM latency are retained. Decision tracing is metadata-only and bounded; snapshots crossing the application boundary remain viewer-filtered.

On failure, `m27-watchdog.mjs` preserves a separate classification, bounded trace tails, screenshot and sanitized owned JVM stacks. It never clicks, submits, passes or invokes session recovery. The measurement ends at the failure and cannot be joined to a later run. A recovered game is additional recovery evidence, not uninterrupted endurance.

Expected full-snapshot coalescing and routine stream reconnection are counted separately from a missing decision. A successful certificate requires at least 7,200 actual measured seconds, multiple complete matches, no unresolved stall, no uncaught browser error and unchanged process/public-generation identity. Final measurements and limitations will replace this in-progress status.
