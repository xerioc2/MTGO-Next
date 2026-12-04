# M2.7 native decision delivery

Status: implementation and validation in progress. The original M2.6 missing mana callback is **unresolved**. No speculative engine or legality correction has been applied. Local checkpoint `6359010f38dcf9411da05952988eabe5b465ac49` preserves the validated M2.6 source before this work.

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

## Bounded, optional diagnostics

Launch the owned stack with `-TraceDirectory C:/Users/xerio/mtgo2.0/.local/xmage-evidence/m27-trace`, and the API with `--DecisionTracePath` pointing to that directory. Both paths remain within workspace `.local`. Browser tracing is opt-in through `mtgo-decision-trace=1`; the validation harness sets it only on the local application origin. Normal launch keeps tracing off.

Each file keeps four segments of approximately 8 MiB. Java also keeps at most 2,048 metadata rows; the browser ring is 2,048 rows with an explicit omission counter. Diagnostic I/O failures or invalid metadata are counted and cannot invalidate gameplay. No Java engine objects, native restore credentials, raw logger messages, hidden card identities or request payloads are written. Native stack collection omits thread names, object values, card/effect frames and command arguments. GC observations contain numeric usage/duration data only. No engine patch, bytecode injection, unsupported prompt reconstruction or additional public listener is introduced.

## Regression scope

`scripts/Test-M27.ps1` runs actual native multi-source colored/generic payment with duplicate, delayed, late and reordered delivery tests, then the existing mana regression. `Test-M26.ps1 -SkipSoak` retains real missing-query recovery, priority/target/sideboard crash restoration, offline transitions, lost acknowledgments, modal and phyrexian/search tests. The test-only authenticated bridge controls can hold or duplicate **received native callbacks**; they never manufacture a prompt, eligible ID or player response. The reorder case releases an actual older informational view after a later blocking query. The late case verifies disabled controls after timeout and accepts only a fresh actual native query on delivery.

Final executed results and the endurance outcome will be added after validation. A later successful run alone will not be described as a root-cause correction.
