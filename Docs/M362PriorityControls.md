# M3.6.2 native priority preferences

The pinned XMage **1.4.63-V2** `SessionImpl.sendPlayerAction` and `updatePreferencesForServer(UserData)` expose optional priority preferences without Swing. Inspected source remains `3094d3759325641498c084f912e33b2149e65143`; archive/binary Git identity limitations from the existing pin remain unchanged. The installed Human player plugin's bytecode and `UserSkipPrioritySteps`/`SkipPrioritySteps` signatures were inspected in addition to the cached `PlayerImpl` and `GameController` sources.

## Contract and boundary

`PriorityControl` is separate from `GameCommand` and `AvailableAction`. The typed request carries an explicit command UUID, protocol, owned player/session/game, fresh state sequence, an operation and an optional structured stop draft. The .NET host and authenticated multiplayer peer forward only to the controlled Java bridge. `/priority` is authenticated, local-only, POST/JSON only and bounded to 8 KiB. The Java parser rejects extra fields, arbitrary action names, noncanonical identities, fractional revisions and nonboolean settings. Existing Host/Origin/ownership/TLS protections remain in force.

| Operation | Verified native interface |
| --- | --- |
| `configure` | Save a future seven-step own/opponent profile; cancel yields and install manual native stops |
| `yield-stops` | Apply that native `SkipPrioritySteps` profile, then send the current verified native boolean pass; restore manual stops at the next native human decision |
| `yield-stack` | `PASS_PRIORITY_UNTIL_STACK_RESOLVED`, with a nonempty current native stack required |
| `cancel` | `PASS_PRIORITY_CANCEL_ALL_ACTIONS` |

The seven configurable native steps are upkeep, draw, first main, before combat, end of combat, second main and end step. The own/other-turn columns configure only the controlled player's priority during those turns; they cannot change another player's preferences. These are the installed SDK's fields; no local scheduler predicts phase progression. Native stack-new-object and combat guard stops remain enabled. The turn-yield action bypasses configured steps in this pinned engine and is therefore not used for this operation. The stack-ignoring F6 action and arbitrary native player actions are not exposed.

Yields require an actual open owned priority decision and its native pass offer. Configuration/cancellation use the fresh owned game context and do not answer a card, mana, target, trigger, replacement or combat decision. The bridge's serialized response lane delivers native requests; receipts acknowledge queueing/delivery, not a resulting game state. Only subsequent native views establish priority and decisions. Command receipts prevent duplicate delivery within their bounded retention; uncertain requests are never replayed.

## Defaults, consent and recovery

Normal Player Mode enables no yield automatically. Merely opening the panel, loading preferences, checking Show optional native yields or editing stop boxes starts no yield. Saving a profile and each yield/cancel require explicit gestures. Saving/canceling restores conservative manual stops; a one-shot profile yield restores them at the next native human dialog, including a mandatory card/mana/target/combat choice. A reset with an uncertain outcome pauses decisions for recovery. Unchecking an enabled yield panel explicitly requests cancellation. Native mana spending, mana sources, targets, trigger order, replacement answers and cast/activation auto-pass preferences retain their manual settings. Holding priority and responding to one's own spell continue through the existing native HOLD/UNHOLD path.

Saved stop boxes are a draft until their profile is explicitly saved to the living bridge. Optional capability metadata prevents these controls being offered by older servers without the endpoint. No new callback inventory tier follows from this preference API.

The installed `SkipPrioritySteps` constructor checks main phases and leaves several other empty steps unchecked. `HumanPlayer.priority` consults these preferences even without a turn-yield flag. M3.6.2 therefore installs all available step stops and combat guards for normal manual play. Earlier milestone matches demonstrated the decisions their native defaults exposed; they did not certify a stop at every empty priority step. The adapter activates unchecked steps only for an explicit bounded profile yield, rather than making profile saving a persistent automatic pass mode.

UI/desktop/gateway refresh does not replay preferences or rules commands. An already requested native yield can continue while the UI is disconnected until the engine stops it or receives cancellation. Living-engine Java bridge restoration requests native cancellation and installs conservative manual preferences; delivery failure remains an uncertain outcome, and no missed phase or decision is reconstructed. Public peer-crash restoration/full rollback remain outside this feature.

The upstream `GameController` source includes a general threading TODO around player-action dispatch. This adapter uses XMage's existing interface on its serialized response executor, as the HOLD path already does; it does not claim to resolve every upstream race. Native unit checks cover strict request scope/mapping and preserved manual flags. Actual UI stop, yield, interruption, cancellation and self-response evidence is recorded separately in [validation](M362VisualValidation.md), including any unobserved combinations.

## Normal stream rotation

Both the local host and gateway retain 30-second upstream budgets. Normal rotation immediately opens a replacement authenticated stream; an on-open event or cached snapshot cannot enable controls. The local host restores the actual browser-abort token after ending its upstream budget and rechecks its session before a bounded, at-most-one-second transport tail. That tail contains only a renewal signal, never a view or game response. Browser closure, shutdown, local revocation and unsuccessful/non-SSE responses suppress it; every replacement gateway request checks remote expiry and ownership again. In-flight commands are neither canceled for rotation nor queued/replayed. Actual wire observations and retained intermediate failures are in the validation record.
