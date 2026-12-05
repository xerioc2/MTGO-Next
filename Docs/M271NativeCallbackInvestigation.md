# M2.7.1 native callback investigation

Status: **M2.7.1 acceptance evidence is complete for the reproduced callback-loss mechanism**. The fresh uninterrupted run completed 7,422.080 seconds, 41 games, 17 matches and 4,325 explicit submissions. All 21,503 callbacks crossed the native delivery path, with zero losses, rejections or diagnostic omissions/errors. Attribution of the older individual failures remains limited. See [independent results](M271EnduranceResults.md). The starting application checkpoint is `29f0a0343c06ab5af006ed10de378c4c990f39f6`; the measured source checkpoint is `d63a9e8`.

## Actual runtime and source provenance

The executed engine is `1.4.63-V2 (build: 2026-11-17 17:59)`, archive SHA-256 `b6f5d182aafd40e531e05647a15245456ff9e7e3d5ef684cd946af397150f191`. [The machine-readable pin](../spikes/xmage/native/pin.json) hashes all 86 server library/plugin jars. The exact Git SHA of that distribution is unverified. The inspected source is [commit 3094d3759325641498c084f912e33b2149e65143](https://github.com/magefree/mage/tree/3094d3759325641498c084f912e33b2149e65143), pinned by normalized source hashes as a separate fact.

Pristine recompilation and offline bytecode inspection confirm the relevant queue, query dispatch, response wait and send behavior in the installed jars. Java 8 versus Java 21 compilation produces synthetic enum/lambda/accessor and null-check differences; whole-artifact source identity is not asserted. Both binary hashes and diagnostic source/build hashes are retained.

## Verified native contracts

| Boundary | Inspected behavior |
| --- | --- |
| `HumanPlayer` | `prepareForResponse` closes the response gate. Priority calls `firePriorityEvent`; mana payment calls `firePlayManaEvent`. `waitForResponse` resets answers, opens the response gate and waits. Response setters wait for that gate before storing and notifying. |
| `PlayerQueryEventSource` | Constructs the actual `PlayerQueryEvent`, then synchronously dispatches it. The probes observe that construction, not an invented creation time derived from client receipt. |
| `GameController` | Routes a query to its actual player/controller's `GameSessionPlayer`. Missing game sessions are observed explicitly. |
| `GameSessionPlayer` / `User` | Creates the callback with the player-specific game view and resolves the user's current native session. Killed game sessions, absent users and disconnected/missing native sessions are separate trace outcomes. |
| `ClientCallbackMethod` / `ClientCallbackType` | Dialogs differ from replaceable game views. Important callbacks cannot come in arbitrary order. Informational full views may be superseded. |
| `ClientCallbacksQueue` | Important and normal FIFO deques each have capacity 100. On overflow the oldest callback of the same priority is removed; important callbacks can therefore be lost. Full return-to-head can discard the returned callback. This is verified behavior, not a diagnosis of an organic stall. |
| Server `Session` | Assigns the integer message ID at enqueue, serializes queue draining, sends up to two callbacks and schedules a flush for the remainder. Important callback lock timeout is 1,500 ms; ordinary callbacks use 300 ms. A busy send returns its callback to the head. Send exceptions invalidate and disconnect the native session. Its default one-way handoff still schedules processing at the client; it does not acknowledge SDK reception. |
| Common `SessionImpl` | Synchronizes enqueue/copy/clear of its waiting list and sorts each drained batch. That historical fix is already installed. The client call is inside a catch around the **whole** drained batch; one exception can abandon the remaining callbacks. Different remoting threads can process different batches. |
| Headless `Peer` | Uses `MageClient`, without Swing. A probe now runs before the existing peer serialization lock, followed by existing duplicate/view/decision filters and normalized immutable snapshots. |

Primary upstream sources: [callback methods](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Common/src/main/java/mage/interfaces/callback/ClientCallbackMethod.java), [types](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Common/src/main/java/mage/interfaces/callback/ClientCallbackType.java), [queue](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Common/src/main/java/mage/interfaces/callback/ClientCallbacksQueue.java), [server session](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Server/src/main/java/mage/server/Session.java), [SDK session](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Common/src/main/java/mage/remote/SessionImpl.java).

The actual type flags are `UPDATE(true,true)`, `MESSAGE(true,false)`, `CLIENT_SIDE_EVENT(true,true)` and `DIALOG`/`TABLE_CHANGE(false,false)`, where the pair means `canComeInAnyOrder`/`mustIgnoreOnOutdated`. Priority (`GAME_SELECT`), mana, target, question, ability, choice, pile and amount callbacks are `DIALOG`. `GAME_UPDATE` and `GAME_UPDATE_AND_INFORM` are `UPDATE`. This explains replaceable views without treating a missing dialog as normal coalescing. `GAME_CHOOSE_PILE` remains outside the implemented browser decision subset.

## Creation-to-continuation tracing

The isolated [diagnostic build](../spikes/xmage/native/README.md) adds query UUIDs at actual HumanPlayer preparation and observes constructed query events, dispatch, recipient/session resolution, callback construction/ID, queue insertion/removal/depth, supersession/overflow, send/lock/handoff, SDK enqueue/drain/batch/dispatch, bridge entry and response storage/wakeup. It changes no rule, queue capacity or response policy. Normal startup keeps this overlay disabled.

A per-run HMAC reference joins server and SDK sessions without exposing native session tokens. Query UUID + game/player identify the native wait. Session reference + callback ID identify delivery. Native callback ID + public generation/game connect normalization to public decision/revision/command UUIDs, .NET reception/SSE publication and Angular receipt/presentation/submission. Each process records UTC and a monotonic clock. Cross-process monotonic values are not compared as a shared epoch; identifiers supply causality.

Both native journals retain four approximately 8 MiB segments and explicit bounded-writer counters. A 4,096-row producer queue, 512 recent player/game query contexts and bounded method/status counters prevent unlimited growth. Existing Java/.NET/browser bounded diagnostics remain active only when requested. No callback payload, choice value, secret, exception message, hidden identity or internal engine object enters these journals.

The first diagnostic pilot found two instrumentation errors: the public XMage plugin loader is child-first, so a main-classpath-only HumanPlayer replacement was ignored; and a thread-local query could be inherited by a subsequent computer-player event. The final setup registers a directory containing only the instrumented HumanPlayer plugin through `PluginUtil.classLoader.addURL`, and checks the actual recipient player before correlating an event. These are diagnostic corrections, not claimed gameplay fixes.

The read-only classifier localizes an observed pending query to construction, dispatch, native session/queue, send/lock, remoting-to-SDK, SDK batch abandonment, bridge normalization, .NET, browser or presentation. It refuses a conclusion if required native evidence is missing or diagnostic omission/error counts are nonzero. It writes the complete bounded timeline and never pays mana, passes, reconnects, retries or repairs a game.

## Scope and limitations

MIT notices are preserved beside the reproducible source transformations. No full XMage source tree or runtime distribution is tracked. The original runtime jars remain unchanged; no JVM agent or injection is used. The offline ASM audit is not a running-engine hook. The optional diagnostic build is local research configuration, not a production architecture change.

Observation first narrowed a real missing starting-player query to remoting handoff before SDK reception. A verdict-preserving public JDK filter-factory probe then captured an actual callback rejected by the cumulative stream byte quota. The isolated bootstrap now registers a message-boundary resource filter through JBoss's public serialization manager interface; original jars and Java wire format remain unchanged. See the complete [causal chain and security regression](M271RootCauseEvidence.md).

This establishes the reproduced loss mechanism, while attribution of the original M2.6 and M2.7 individual stalls remains limited. Unknown native query categories, controller-change/card combinations and other unobserved transport defects remain possible. The engine exposes no verified deterministic shuffle-seed contract or rules-level command acknowledgment. [Regressions](M271RegressionValidation.md) and the fresh [endurance outcome](M271EnduranceResults.md) determine milestone acceptance.
