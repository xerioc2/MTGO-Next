# M2.7 native decision delivery

M2.7.1 evidence clarification: the headless bridge disables the `SessionImpl` logger to protect native session values. Absence of an SDK batch error in these older logs cannot rule out a batch exception. The newer [source diagnostics and evidence](M271RootCauseEvidence.md) capture safe callback/batch exception metadata before that logger. Historical run files and conclusions about unknown creation-to-reception boundaries remain preserved.

Status: **M2.7 partially complete**. The original M2.6 missing mana callback is **unresolved**, and a new unforced native priority stall is preserved with causal tracing. No speculative engine or legality correction has been applied. Local checkpoint `6359010f38dcf9411da05952988eabe5b465ac49` preserves the validated M2.6 source before this work.

## Preserved failure evidence

The M2.6 attempt stopped after 5,143.586 seconds, 25 certified games in nine complete matches and 2,902 Angular submissions. The unfinished tenth match is excluded from those counts. Its preserved game is `e73bcb7d-56bd-44ac-bebc-a6d4af090b90`; the saved native match view identifies Game 3. The bridge retained a consumed `GAME_PLAY_MANA` decision displaying Pay `{1}{R}` for Goblin Piker. Native thread inspection found `HumanPlayer.waitForResponse` inside `playManaHandling`. Reconnecting to the **same** native game/table/player returned Pay `{1}`. The earlier red payment had executed; retrying it would have been wrong.

This rules out a purely Angular/SSE loss as a sufficient explanation: the bridge's own saved normalized state had not advanced to the remaining-cost query. It does not prove whether the next prompt was omitted before callback creation, failed in native delivery, or was filtered before normalization. M2.6 did not retain a per-callback trace capable of distinguishing those boundaries. Both an additional mill priority stall and the mana stall remain separate preserved failures, not successful endurance runs.

The inspected source is pinned to [`3094d3759325641498c084f912e33b2149e65143`](https://github.com/magefree/mage/tree/3094d3759325641498c084f912e33b2149e65143). The executed archive hash remains separately pinned; its exact Git revision is unverified. Read-only `javap` inspection confirms that the installed SDK already contains the synchronized callback copy/clear fix. It is not appropriate to claim that applying that historical fix solves this run.

## Pipeline and observations

| Boundary | Actual contract / diagnostic observation |
| --- | --- |
| Engine creates a player query | `HumanPlayer.prepareForResponse` precedes `game.firePlayManaEvent`, followed by `waitForResponse`. The supported client callback has no creation timestamp or application command acknowledgment. Creation time is **not directly observed**; it must not be invented from receipt time. |
| Server callback registration/queue | `GameSessionPlayer.playMana` creates a `GAME_PLAY_MANA` callback. `Session.enqueueCallback` assigns its integer message ID. Native dialogs use the important FIFO queue; replaceable views use a separate queue. Engine warning/error and GC signals are observed without message bodies. |
| SDK delivery | `SessionImpl.CallbackHandler` synchronizes enqueue/copy/clear and sorts each drained batch. Processing can involve different remoting threads; the bridge retains independent event, view and decision watermarks. |
| Bridge entry | `native.callback_entered` records the native callback method, message ID, public generation and current authorized game/player correlation. It marks entry after the existing peer serialization lock, not a network packet-arrival timestamp. |
| Filtering / normalization | Duplicate, foreign-game and outdated-view/prompt decisions have explicit trace codes. A fresh normalized decision receives a new public UUID. No names, card lists, targets or choice values enter the journal. |
| Revision / publication | `bridge.snapshot_assigned` identifies the complete snapshot. Each stream retains one latest snapshot; coalescing complete views is expected. `bridge.sse_sent` is recorded after write/flush, using a streaming projection of correlation fields. |
| .NET validation | `api.snapshot_received`, `api.snapshot_current` and `api.snapshot_filtered` retain generation/game/decision/revision correlation. Existing ownership, hidden-information and retired-session validation still apply. |
| Browser / DOM | Opt-in `frontend.sse_received`, filtering/application, UI presentation, explicit submission and receipt records are retained in a bounded local ring and drained by the harness. They never record cards, prompts, choices, cookies or tokens. |
| Submission / acknowledgment | `native.send_started` and `native.rpc_returned` distinguish dispatch from a transport return. A true SDK return is **not** an engine rules acknowledgment. Later authorized views/new native queries establish progress; `engineAcceptance` remains unconfirmed in receipts. |
| Stalled progress | The existing bridge watchdog invalidates uncertain controls. The unattended harness stops and captures the journal tails, browser state and sanitized native wait stacks. It does not pass, pay, recover or replay automatically. |

Primary contracts: [SessionImpl](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Common/src/main/java/mage/remote/SessionImpl.java), [ClientCallbackMethod](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Common/src/main/java/mage/interfaces/callback/ClientCallbackMethod.java), [ClientCallbacksQueue](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Common/src/main/java/mage/interfaces/callback/ClientCallbacksQueue.java), [server Session](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Server/src/main/java/mage/server/Session.java). The important and normal queues each have a 100-item bound. Ordinary view coalescing and full-snapshot revision gaps are not proof of a lost blocking prompt.

## Failure hypotheses and evidence

| Possible boundary | Evidence and remaining uncertainty |
| --- | --- |
| No native query created | The game thread was waiting for a response and reconnection supplied the remaining generic payment. Neither observation timestamps creation of the missing query. Creation versus dispatch remains unresolved. |
| Missing callback or native queue drop | Native dialogs use the important queue. The installed SDK already protects enqueue/copy/clear under one lock. Preserved logs contain no callback-queue warning around the original stall; absence of a warning does not prove delivery. Native server queue depth is not available through the verified client contract. |
| Callback batch exception | `SessionImpl` catches exceptions around a whole drained batch, so a failing callback could prevent later callbacks in that batch from executing. The original owned bridge logs contain no `handleCallback error`; this is an inspected risk, not an established cause. New sanitized native error signals improve detection. |
| Prompt classification or unknown type | `GAME_PLAY_MANA` was recognized for the first payment, and same-game restore returned the same recognized method for the remaining payment. The old run recorded no unsupported prompt. A particular callback before normalization is still unobserved. |
| Out-of-order view or duplicate suppression | Event deduplication, informational-view ordering and blocking-decision ordering have independent watermarks. Actual duplicate-prompt and older-view delivery tests preserve the current query. A missing original per-callback trace prevents proving which filter, if any, ran during M2.6. |
| Multi-step payment or supersession | Real colored-to-generic payment and actual multi-source/X/hybrid/phyrexian fixtures pass separately. Restoring during partially paid Lava Axe preserves its remaining generic cost and rejects the old public ticket. These tests demonstrate supported paths, not a correction of the original loss. |
| Native recovery transition | The old game remained in its current generation until deliberate recovery. A recovery transition is not supported as the cause of the original gap. Recovery is tested separately and is disabled during the fresh endurance run. |
| .NET revision filtering, SSE, Angular replacement | The saved bridge state itself lacked the fresh prompt. A downstream-only failure cannot explain that evidence. New traces still cover these boundaries, since they can cause other failures. |

The original owned server/bridge logs were reviewed by error code and timestamp without exporting their raw messages. Remoting exceptions around deliberate session transitions are present, but none coincide with the original mana stall. There is no evidence-supported code correction to apply to the engine or callback ordering at this point. Detection, causal tracing and independent recovery validation are the safe changes.

## Bounded, optional diagnostics

Launch the owned stack with `-TraceDirectory C:/Users/xerio/mtgo2.0/.local/xmage-evidence/m27-trace`, and the API with `--DecisionTracePath` pointing to that directory. Both paths remain within workspace `.local`. Browser tracing is opt-in through `mtgo-decision-trace=1`; the validation harness sets it only on the local application origin. Normal launch keeps tracing off.

Each file keeps four segments of approximately 8 MiB. Java also keeps at most 2,048 metadata rows; the browser ring is 2,048 rows with an explicit omission counter. Diagnostic I/O failures or invalid metadata are counted and cannot invalidate gameplay. No Java engine objects, native restore credentials, raw logger messages, hidden card identities or request payloads are written. Native stack collection omits thread names, object values, card/effect frames and command arguments. GC observations contain numeric usage/duration data only. No engine patch, bytecode injection, unsupported prompt reconstruction or additional public listener is introduced.

## Regression scope

`scripts/Test-M27.ps1` runs actual native multi-source colored/generic payment with duplicate, delayed, late and reordered delivery tests, then the existing mana regression. `Test-M26.ps1 -SkipSoak` retains real missing-query recovery, priority/target/sideboard crash restoration, offline transitions, lost acknowledgments, modal and phyrexian/search tests. The test-only authenticated bridge controls can hold or duplicate **received native callbacks**; they never manufacture a prompt, eligible ID or player response. The reorder case releases an actual older informational view after a later blocking query. The late case verifies disabled controls after timeout and accepts only a fresh actual native query on delivery.

Executed native duplicate, delayed, 20-second late, older-view, multi-source/X/hybrid/cancel and partially paid crash-recovery regressions passed. The late case crossed the watchdog threshold, disabled old controls, then accepted a fresh actual callback without replay. All 12 M2.4 scenarios and the bounded M2.6 recovery/security/modal/phyrexian suite passed. These tests do not correct the unresolved original loss.

The first M2.7 required attempt stopped on a separate browser-activation failure after 54.85 minutes. Its fresh priority query is observed at every delivery boundary through DOM presentation; no subsequent player submission/native send exists. The watchdog correctly identified an engine awaiting explicit input. A controlled disconnect during a pointer gesture reproduced a suppressed click without a POST. The test harness now uses guarded, atomic DOM activation of the real Angular control, with synchronous fetch-start observation and no repeat after a request starts. This is an automation correction, not a correction of the original missing native mana callback. See the independently preserved [endurance outcomes](M27EnduranceValidation.md).

## Newly captured unforced native priority stall

A separate short harness validation ran from **20:18:24 to 20:20:52 UTC**, then failed after **148.132 seconds**, two certified games/one complete match and 486 accepted UI decisions. Its unfinished second match is excluded. There was no injected native fault, browser reload, generation change or recovery. The trace contains:

1. `native.send_started` at **20:20:34.7495377 UTC**, command `c5bce5ed-1f4b-4820-9829-64c7c68509f9`, responding to native priority callback 2,424.
2. `native.rpc_returned` one millisecond later, explicitly labeled transport-only.
3. Later informational native callbacks/views through message 2,433 and snapshot 3,391. No fresh blocking callback enters the bridge, and no subsequent blocking callback is logged as duplicate, outdated or foreign before normalization.
4. The bridge watchdog invalidates the consumed ticket at **20:20:50.1547645 UTC**, snapshot 3,392. The browser receives the unknown state with zero available actions.
5. A sanitized JVM stack shows the engine in `HumanPlayer.waitForResponse → HumanPlayer.priority → GameImpl.playPriority`. There are no native warning/error signals or matching SDK-batch/queue-overflow/remoting errors in the owned logs.

The automatic collector initially used `unresolved_before_bridge_boundary`. A subsequent **read-only** collector regression identifies `native_human_wait_without_fresh_viewer_callback`, using actual wait stacks plus the absent viewer callback, and verifies zero gameplay POSTs. It does not attribute the unnamed native thread to a player using unobserved data. This test game had one human and a native computer seat.

This reproduces a missing-prompt failure class before bridge reception, distinct from the first run's cancelled browser activation. It still does not establish whether XMage omitted query creation, server delivery lost it, or the SDK failed before `MageClient.onCallback`. The installed server bytecode also contains the important/normal FIFO queues, serialized draining and unsuccessful-send return-to-head behavior; its unused `reportDropped` method is a no-op, while important queue overflow separately logs a warning. Merely applying those existing upstream fixes would not be a supported correction.

The short-run directory is `.local/xmage-evidence/m27-soak/2026-12-04T20-18-17-076Z`; original classifier, trace tails, screenshot and native waits remain there. `.local/xmage-evidence/m27-native-stall.json` records the correlated facts. The owned process was left intact for inspection; no uncertain action was replayed. Further endurance retries were stopped after this evidence, rather than selecting a run that happened to pass.

The next reliability work needs query-creation and server enqueue/send/SDK-arrival observations at this unresolved boundary, using a separately version-pinned diagnostic upstream build. Keep that work isolated from application contracts and do not infer a legal response from an old GameView. Re-run the same fault suite and a new independent 120-minute measurement after an evidence-supported correction.
