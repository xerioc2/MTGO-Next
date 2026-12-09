# Priority and saved preferences

Manual priority remains the default. Opening Settings, enabling the display of yield buttons, loading a saved profile or editing a checkbox starts no yield. The normal pass button submits only the currently offered native priority response. Hold priority remains explicit for an offered play/activation.

| Control | Native behavior |
|---|---|
| Pass once | Offered `sendPlayerBoolean(false)` at an owned priority decision |
| Yield current stack | `PASS_PRIORITY_UNTIL_STACK_RESOLVED`; the native recorded stack-addition time stops it when new objects are added |
| Yield to configured stop | Explicit one-shot pass with the supplied native stop profile; restore all manual stops on the next native human dialog |
| Cancel native yields | `PASS_PRIORITY_CANCEL_ALL_ACTIONS` and restored manual stops |
| Reset saved yield profile | Remove local preference storage, restore all checked stops, and explicitly configure that manual profile if an active owned session exists |

New stack-object and combat guard stops remain enabled. The pinned turn-yield bypasses configured step stops and is not presented as “yield to stop.” Stack-ignoring yields are not exposed. Preference uncertainty disables yielding and requires synchronization/explicit cancellation; no uncertain command is replayed.

The pinned native `PlayerAction` interface has no verified trigger-specific automatic priority-yield command. Its text/ID auto-answer actions concern separate player questions and cannot safely stand in for priority yields. **Yield matching occurrences**, **always yield to a trigger**, and automatic cross-game trigger yields remain unavailable. No target, modal choice, may effect, cost, replacement decision or unrelated trigger order is authorized by yielding.

Settings exposes the saved phase-stop profile, local reset and current-game native ordering preferences. Ordering preferences are labelled separately; they are not yields and are not persisted across games. UUIDs/original ability IDs are not assumed stable between newly constructed games. Exact native rules text is used only for an explicitly requested game-scoped ordering policy.

See [TriggerOrdering.md](TriggerOrdering.md) and [validation](StackValidation.md). Existing M3.6.2 priority evidence remains distinct from new focused witnesses; neither implies every native yield variant is supported.
