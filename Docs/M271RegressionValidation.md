# M2.7.1 regression validation

Status: **focused regressions and the independent endurance acceptance checks passed**. This document records executed checks, not planned passes. Historical individual-run attribution and scope limits remain in the [causal report](M271RootCauseEvidence.md).

| Check | Executed result |
| --- | --- |
| Backend `dotnet test --no-restore --verbosity minimal` | 74 passed, zero failures/skips. Includes projection, hidden information, ownership, retired generations, stale decisions, transport, authentication, recovery contracts and trace metadata. |
| Frontend `npm.cmd test -- --watch=false` | 49 passed. Added cases cover failed library bootstrap/read-only retry, pairing versus expiry, disconnected native session status and non-green unknown/failed decisions. |
| Release .NET build | Succeeded with zero warnings/errors after stopping the verified API that held the prior artifacts open. The initial attempt hit those file locks; it was not a source compilation failure. |
| Angular production build | Succeeded; final initial assets 246.22 kB, estimated transfer 65.83 kB. |
| Native controlled transport checks | Passed actual 100-item important overflow/FIFO, supersession, return-to-head overflow, send exception/invalidation, 1.5-second callback lock contention, retained flush, SDK reordering and injected drained-batch abandonment. |
| Read-only failure classifier | Four tests passed across engine/queue/send/SDK/bridge boundaries, missing evidence/omissions, foreign player exclusion and engine continuation. These scalar metadata tests are not gameplay. |
| Chrome failed catalog fetch | Before: green ready + generic fetch error. After: backend unavailable + actionable API explanation; zero gameplay POSTs/page errors. |
| First native diagnostic pilot | Seven certified games/three matches, 799 submissions, 239 seconds; no injected native fault. HumanPlayer probes were not loaded, so this is excluded from complete-path certification. |
| Second focused native run | Seven certified games/three matches, 777 submissions, 234.32 seconds; HumanPlayer preparation/wait/response probes active, zero native diagnostic omissions/errors. A recipient correlation defect was subsequently corrected before the final diagnostic build. |
| Existing M2.7 and M2.6 full native suites | Passed after the transport correction: duplicate/delayed/20-second-late/reordered decisions, mixed/generic/colored/X/hybrid mana, cancellation, deterministic restored startup, crash recovery, sideboarding, missing acknowledgment, stale context, modal/phyrexian choices, engine loss and security. All twelve Java/native programs passed. |
| Reordered restored startup | Before-fix crash-recovery test organically exposed fresh mana callback 6 followed by startup callback 3 clearing its ticket. The corrected deterministic test delays the actual startup callback 1,200 ms and passes fresh-action/no-replay/old-ticket rejection checks. |
| Full browser health matrix | Eight cases passed with zero gameplay POSTs, including actual revoked cookies, secure re-pairing, missing pairing, offline/read-only retry and injected engine/session projections. These UI-only faults are not presented as engine gameplay. |
| Actual API outage/restart | Passed distinct backend-unavailable state, dropped acknowledgment with one POST, old-cookie rejection, secure re-pairing and same native game/generation with zero post-restart gameplay replay. |
| M2.4 twelve gameplay/browser scenarios | All twelve passed again after the transport correction: first/double strike, combined keywords, trample, prevention, multiple/partial/all-invalid targets, repeated target, revised divided damage and competing exile/library replacements. An earlier owned-port teardown race was corrected with a bounded release wait; no gameplay assertion failed at that stop. |
| Pre-fix M2.5 full matches | First attempt passed three-game and two-game matches, then captured missing native callback 2547 during the computer match. A diagnostic-only repetition passed all game/stress assertions but recorded an actual filter rejection and lost informational callback 2580; it is not certified clean transport. |
| Post-fix M2.5 full matches | Passed ten games/four matches, 953 UI submissions (192/167/344/250), including computer opponent, consecutive matches, native deck validation, security and large-board/long-log stress. The persistent client recorded no filter rejection or diagnostic loss. |
| Mock smoke | Passed shell/proxy, 24-card collection, isolated draft save, SSE, twelve replay transitions, duplicate commands, hidden identities and rejected foreign origin. |
| Message-boundary filter correction | Identical encoded callbacks: original reader loses synthetic dialog 168, corrected reader delivers all 220. Original and corrected readers both reject identical oversized array/depth/reference/byte fixtures; unregistered streams fail closed. |
| Invalid serialization launch configuration | Missing `java.io` cache access is rejected during upstream input-class initialization; missing global policy is rejected by the manager. The initial negative-test harness expected an `IOException`, but the installed upstream class fails earlier with `InaccessibleObjectException`; the final check asserts that actual fail-closed boundary. |
| Fresh uninterrupted endurance | Passed 7,422.080 seconds, 41 games/17 matches and 4,325 explicit UI submissions/POSTs. Zero failures, rejections, unsupported prompts, native delivery errors, diagnostic loss, reloads or gameplay replay. |
| Independent delivery/cohort audit | All 21,503 callbacks constructed/queued/removed/handed off/received/dispatched/entered bridge. Zero gaps across all eleven important methods, including startup/sideboard. All 286 artifact/source hashes, service identities and public generation unchanged. Final match finished, connected state, completed decision, zero actions and zero native human/mana waits. |
| Normal service restoration | Secure-paired Chrome read-only verification passed three saved starter decks, initial mock snapshot, healthy idle native lobby and disabled Java/.NET/browser detailed tracing; zero gameplay POSTs. Test controls are off. |

The first resumed mana check passed mixed mana, X, hybrid, cancellation and browser SSE recovery, then exposed the restoration ordering defect above. The evidence was preserved and the supported bridge correction was tested; the failed attempt is not relabeled a pass. A separate native-check run initially exited before its asynchronous trace writer had drained. The check now waits on actual written/counter totals within a five-second bound and passes without arbitrary sleep or omitted evidence.

The controlled native SDK test proves only the injected failure mechanism. No game result, callback count or short-run duration satisfies the separate uninterrupted 120-minute requirement. The [sanitized focused-validation record](Validation/XMage-M271-Regressions-2026-12-04.json) preserves final builds, counts, actual API restart, eight Chrome health cases and the post-fix persistent-client results. Endurance is recorded separately.

## Repeatable checks

Use isolated application storage and the documented local API/production-client startup. Do not run multiple native suites against the same ports concurrently. These are the executed check entry points:

```powershell
dotnet test --no-restore --verbosity minimal
dotnet build -c Release --no-restore --verbosity minimal
Push-Location src/frontend
npm.cmd test -- --watch=false
npm.cmd run build
Pop-Location
node spikes/xmage/native/prepare.mjs
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/Test-NativeDiagnostics.ps1
node --test spikes/xmage/native/analyze-delivery.test.mjs
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/Test-M27.ps1 -NativeDiagnostics
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/Test-M24.ps1 -NativeDiagnostics
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/Test-M25.ps1 -NativeDiagnostics
```

The M2.7 entry point includes M2.6 without its older soak. Java's twelve programs run with an owned server through that suite. M2.4/M2.5 were also executed with an explicitly borrowed server owned by the test parent. On a fresh idle native lobby, `node spikes/xmage/m271-browser-health.mjs --all` verifies the final production health matrix without gameplay POSTs. On a fresh isolated mock replay, `node scripts/smoke.mjs` exercises twelve transitions and saves only the selected test draft. [Endurance instructions and outcome](M271EnduranceResults.md) retain the independent 7,200-second threshold.
