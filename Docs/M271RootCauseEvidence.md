# M2.7.1 root-cause evidence

Status: **a real callback-loss mechanism is established, corrected and validated by a fresh uninterrupted 123-minute-42-second run**. A cumulative Java deserialization byte limit rejected a live remoting callback before SDK reception. After correction, all 21,503 callbacks were queued, handed off, received and dispatched without rejection or loss. Attribution of the original M2.6/M2.7 individual failures remains unproven because those runs did not record filter metrics. No queue-capacity or rules correction is claimed.

## Preserved historical failures

The M2.6 run failed after 5,143.586 seconds, 25 certified games/nine complete matches and 2,902 submissions. Native game `e73bcb7d-56bd-44ac-bebc-a6d4af090b90` awaited mana after a red payment. Same-game restoration returned the remaining generic cost, proving that replaying the red payment would have been wrong. Creation/enqueue/SDK tracing was absent, so its exact loss boundary cannot now be recovered.

The M2.7 required attempt stopped after 3,291.148 seconds, 16 certified games/seven matches and 1,871 submissions. Its fresh priority prompt reached the browser DOM, but no subsequent submission began. That run failed browser activation; it must not be described as a recurrence of native callback loss.

A separate M2.7 short run stopped after 148.132 seconds, two certified games/one match and 486 submissions. Game `b322ad4c-fe62-4587-b6ad-cf8009b0f835`, public generation `6ba26eb6-1f4b-4b33-88e5-0b40adda6fb7`, last command `c5bce5ed-1f4b-4820-9829-64c7c68509f9`: priority callback 2,424 was submitted at 20:20:34.7495377 UTC, then only informational callbacks through 2,433 entered the bridge. Native HumanPlayer was waiting for priority. That establishes an unresolved boundary before bridge decision reception, not proof of queue overflow or a named lost callback.

## Confirmed diagnostic blind spot and injected mechanism

The headless bridge intentionally sets the `SessionImpl` logger to `OFF`; native SDK logs can contain sensitive session values. Earlier statements that no SDK batch error appeared in the owned logs therefore cannot rule out such an exception. Re-enabling verbose native logging would be an unsafe diagnostic shortcut. The new source probe records safe exception type, actual failed callback ID, batch UUID and explicitly abandoned later callbacks before that suppressed logger.

A deterministic test against the actual native `SessionImpl.CallbackHandler` enqueues callbacks 1 and 2, then receives callback 3. Without a fault the batch is delivered in ID order. With an injected client exception on callback 1, callbacks 2 (a `GAME_PLAY_MANA` envelope) and 3 never reach the client, and the already-drained waiting list is empty. Callback 4 is subsequently delivered, demonstrating how later traffic can continue after a skipped dialog. The diagnostic identifies the failed callback and abandoned mana envelope without exporting the exception message.

This proves a real SDK failure mechanism. It does **not** prove that this exception happened in the historical games. The bridge already catches most callback processing errors internally. No per-callback retry, automatic response or speculative upstream batch correction has been introduced.

## Browser contradiction: independently reproduced and corrected

An authenticated real browser first loads the healthy local native lobby. Deliberately aborting `/api/decks` reproduces `XMage ready`, `Waiting for game` and `Failed to fetch`, with zero gameplay POSTs. `selectEngine` had set lobby readiness before awaiting the deck library; its failure handler left readiness enabled. The screenshot alone cannot reveal whether the owner's original transport failure was a stopped API, lost network or another fetch error.

The UI now invalidates readiness on failed setup, distinguishes backend reachability, pairing, authentication, engine, disconnected session and synchronization states, and retries the full **read-only** idle setup on Synchronize. The API emits safe structured authentication/engine codes. An idle native lobby has a distinct no-active-game response rather than being reported as an unavailable bridge. SSE failures probe authenticated read-only status when necessary. No mutation is automatically repeated.

The autonomous Chrome regression verifies `Backend unavailable` with the actionable local API explanation after the injected catalog failure, zero gameplay POSTs and zero page errors. Additional cases and final validation are recorded in [the regression report](M271RegressionValidation.md).

## Actual native timeline

The focused run preserved an actual mana-query timeline in `.local/xmage-evidence/m271-verified-timeline.json`: query `57e11924-3bae-42ae-a1a8-09fa052169a8`, game `9e1245ed-3d5e-4802-bbd0-b87b4d8c672a`, native callback 91. Observed stages include engine preparation/construction, server dispatch/assignment/construction, message ID/queue/send/handoff, SDK receipt/batch dispatch, bridge normalization, .NET reception/SSE, explicit response and HumanPlayer storage/wakeup. Browser presentation records are retained by the same focused run's separate public-decision journal.

The later live filter reproduction below establishes a transport loss mechanism. Keep that observation, the verified browser defect and attribution of the individual historical failures as separate claims. The fresh independently checked endurance run is recorded below and in the separate results report.

## Newly reproduced restoration defect and supported correction

The native mana-recovery regression exposed an additional real ordering defect. This test intentionally killed the bridge; the callback reordering itself was **not injected** on the failing attempt. Restored game `8da84510-4d45-4f43-80ff-56eba22892f6`, generation `6c2bd7ba-bc01-44aa-ab45-58d7633e9f7b`:

| UTC, December 4 | Observation |
| --- | --- |
| 23:19:15.449 | Native mana callback 6 normalizes fresh decision `9ec5307c-67f7-495f-aeef-aa868111584c`. |
| 23:19:15.470 | Informational callbacks publish snapshot 5 with the open ticket. |
| 23:19:15.472 | Earlier `START_GAME` callback 3 enters the bridge after the fresh query. |
| 23:19:15.481 | Earlier `GAME_INIT` callback 4 is filtered as an old view. No new decision is opened. |
| 23:19:16.385 | .NET/SSE still publish snapshot 5 containing the previously normalized ticket. |
| 23:19:16.831 | One explicit UI submission uses that displayed ticket. |
| 23:19:16.842 | Bridge rejects it as `Wrong game or decision`; no new native command is sent. |

The `START_GAME` branch cleared `PROTOCOL.decisionId` when match status was still `restoring`, although a real same-game view and query had already arrived. It did not publish a corresponding cleared snapshot. The protocol and displayed immutable snapshot therefore disagreed. `.local/xmage-evidence/m271-recovery-start-race.json` preserves the bounded before-fix evidence and zero native sends after restoration.

The correction preserves an existing same-game native view/decision when late startup metadata arrives, advances restoring match metadata to playing, and obtains the actual game chat binding without rejoining the game or submitting an action. It retains ownership/table/player checks, initial game startup, different-game transitions and stale command rejection.

The deterministic regression then deliberately holds the **actual native** restored `START_GAME` callback for 1,200 ms. It verifies that the fresh ticket survives its release, match status is playing, old-generation commands fail, and a fresh native mana action executes successfully. That regression passed with zero automatic gameplay replays. These test controls are authenticated, require test mode at the bridge boundary, and are disabled in normal and endurance launches.

This fixes the demonstrated bridge restoration defect. Neither historical unforced missing-prompt run used a recovery transition at its failure, so this evidence does not establish their root cause or justify declaring the original reliability blocker solved.

## Confirmed live transport loss: a stream-lifetime filter quota

The first full-match validation with native creation/delivery probes organically stopped during the computer match's next-game transition. Native game `77d5c4dc-c554-456c-b713-361539dced8f` prepared query `bf0f87a5-b246-4d9b-b3ca-28f4c68dd9dc` at **23:56:40.7414668 UTC on December 4**. The server constructed, assigned, queued and removed `GAME_TARGET` callback **2547**, acquired its callback lock and returned from remoting handoff at **23:56:41.7427983**. SDK receipt was absent, while HumanPlayer opened its response wait. There was no response until the test's orderly teardown. Adjacent callbacks through 2546 had arrived. This localizes the observed decision loss to **remoting handoff → SDK reception**, without asserting queue overflow. The metadata-only evidence is in `m271-native-transition-gap.json` and `m271-sideboard-transition-failure.json` under `.local/xmage-evidence`.

A repeated-stream experiment then used the actual pinned `JavaSerializationManager`, unchanged JVM filter settings and 220 individually valid 100,000-byte arrays. The original reader rejected frame **169** after 168 valid frames. JBoss resets object handles between messages, but Java's filter byte/reference counters still describe the reused input stream. The 16 MiB setting therefore acted as a connection-lifetime quota rather than the intended message resource budget. This experiment alone was not treated as proof of the live failure.

The diagnostic-only `SerializationProbe` then preserved every original filter verdict and recorded only numeric rejection metadata. During a fresh real full-match run, it observed this unforced failure at **00:16:18.479018 UTC on December 5** (December 4 locally):

| Observation | Value |
| --- | --- |
| Rejection reason | `max_bytes` |
| Stream bytes consumed | **16,782,985**, exceeding 16,777,216 |
| Depth / references / array length | 8 / 170,103 / not an array check; the other configured limits were not exceeded |
| Previous callback 2579, `GAME_UPDATE` | Handed off and received by SDK |
| Callback **2580**, `GAME_UPDATE_AND_INFORM` | Handoff at 00:16:18.4785182; **not received by SDK** |
| Following callbacks 2581–2584 | Received, including the next `GAME_SELECT` |

`m271-live-filter-rejection.json` preserves the rejection, neighboring handoffs/receipts and contemporaneous native counter snapshots. There was no injected drop, overflow or modified filter threshold. The run finished its game assertions, but its actual callback loss disqualifies it as clean transport validation. All pre-fix native journals are archived separately at `.local/xmage-evidence/m271-unfixed-transport-trace`; pre-fix full-match reports are retained in `m271-before-transport-fix`.

The exact installed JBoss Remoting 2.5.4.SP5 bytecode was inspected. Its one-way callback handoff can return without SDK processing having completed; a transport return cannot establish that a player query arrived. The [upstream remoting guide](https://docs.jboss.org/jbossremoting/2.5.3/html_single/) explains the asynchronous callback distinction. Java's [filter metrics contract](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/io/ObjectInputFilter.FilterInfo.html) describes stream consumption rather than a per-message byte count. An earlier SDK logger blind spot remains a separate risk; no SDK batch exception occurred in this captured loss.

## Supported correction and retained security

`BoundedJavaSerializationManager` uses the existing public `SerializationStreamFactory` registration for the `java` and `default` managers. It preserves the Java wire encoding and delegates one message read to the pinned upstream implementation. It applies the existing filter to metrics relative to a verified `receiveObject` message boundary, keeps class/depth/array policy intact, and clears the native input handle cache after a frame. Startup refuses this accounting if upstream cache cleanup cannot use the launcher's existing `java.io` opening. The retained counters before each new frame are conservative: trailing unobserved work from the preceding frame can be charged to the next. Unknown streams, missing policies, unsupported filter factories, concurrent reads or counter regression fail closed.

The launcher flags remain **depth 128, references 200,000, arrays 200,000 and bytes 16 MiB**. No lifetime threshold was merely enlarged or disabled. Other Java deserialization, including independently compressed views, retains its existing global policy. No native queue size changes, callback resend, player-response retry, fabricated view, automatic priority pass or engine restart is part of this correction.

`FramePolicyChecks` writes one identical byte stream of 220 synthetic native priority/mana callback envelopes. The original reader drops dialog **168**; the corrected reader delivers all 220 with unchanged method/game/message IDs and payload bytes. Both readers reject the same over-budget single-message array, deep graph, 240,000-reference graph and greater-than-16-MiB array graph. An input stream not registered through the manager is rejected. The original serialization tests remain intact. These are transport/security tests, not fabricated gameplay.

The earlier pinned Swing callback source also explicitly handles startup after game data. That supports the separate restoration fix, not the filter diagnosis: [CallbackClientImpl](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Client/src/main/java/mage/client/remote/CallbackClientImpl.java). Its saved research copy is ignored source, SHA-256 `f58efc0164f24b310dd6be3db987292578c548bd00f0bb2f1a7ca6d3055a1d59`.

The fresh required run passed after post-fix regressions: 7,422.080 continuous seconds, 41 games, 17 matches and 4,325 explicit submissions, with no failed/rejected submission, unsupported prompt, native delivery failure, diagnostic loss or recovery. The [endurance report](M271EnduranceResults.md) and [all-important-callback audit](Validation/XMage-M271-Audit-2026-12-04.json) retain the measured evidence. The observed filter failure is a demonstrated callback-loss cause; similarity does not retroactively prove that every older stall had this cause.

## Complete path observed during the required run

The [sanitized actual mana timeline](Validation/XMage-M271-DeliveryTimeline-2026-12-04.json) records required-run game `1c11fb53-a8e2-4a80-bbcc-fd4e8dedf192`, query `e08a2172-1f72-4c5e-80be-494652150026`, callback **637**, public ticket `0e0180db-68b0-459d-bdc1-888904950722` and submission `11a414c6-cd33-4155-b3ec-8e76dc494ce6`. It is a completed actual query, independent of whether the full run subsequently succeeds.

| UTC, December 5 (December 4 Central) | Observed boundary |
| --- | --- |
| 00:59:49.1923473 | Human preparation, actual query construction, server dispatch and player assignment; separate monotonic timestamps retained. |
| 00:59:49.1953437 | Callback constructed, ID 637 assigned, important queue depth 1, removed to depth 0, lock acquired and remoting handoff/return; session valid. |
| 00:59:49.1963470 | Human wait opens; SDK receives and dispatches callback 637; bridge entry observed. |
| 00:59:49.1993459 | Bridge normalizes the new public ticket at revision 878. |
| 00:59:49.2015378 / .2019281 | .NET receives the snapshot and publishes SSE. |
| 00:59:49.202 | Angular receives that revision/ticket. |
| 00:59:50.726 | One explicit UI activation submits the ticket after the configured 1,500 ms pacing delay. |
| 00:59:50.727 | Angular's lifecycle marker observes the matching committed DOM. |
| 00:59:50.7318112 | Bridge begins the single native response; command ID matches the browser submission. |
| 00:59:50.7328106 | HumanPlayer enters/stores the response and wakes with an answer; distinct native monotonic timestamps retained. |

The Angular lifecycle marker can run on a later change-detection cycle, including after the click that observed an already-present button. It is not a first-paint latency measurement. The activation driver separately checks the current DOM generation/game/decision/revision and enabled native action before clicking once. The soak's independent animation-frame observer measures SSE-to-DOM latency. Cross-process monotonic clocks are not treated as one shared epoch, and RPC return alone is never a rules acknowledgment.
