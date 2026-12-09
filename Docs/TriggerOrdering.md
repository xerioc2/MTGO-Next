# Native pending-trigger ordering

These controls concern **pending triggers**, before placement. Already stacked spells and abilities cannot be reordered. APNAP and the controlled player's eligible choices remain native decisions. The pinned source is XMage revision `3094d3759325641498c084f912e33b2149e65143`, inspected alongside installed 1.4.63-V2 bytecode.

The native [GamePanel handler](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Client/src/main/java/mage/client/game/GamePanel.java) sends the preference followed by the selected UUID for first, or a null UUID to refresh for last. [HumanPlayer](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Server.Plugins/Mage.Player.Human/src/mage/player/human/HumanPlayer.java) re-evaluates native eligible triggers. “First” means placed first, therefore lower on the stack and usually resolving later.

| Native command | Actual meaning |
|---|---|
| `TRIGGER_AUTO_ORDER_ABILITY_FIRST/LAST` | Find the offered pending ability, remember its native original ability ID, prefer it in subsequent placement choices |
| `TRIGGER_AUTO_ORDER_NAME_FIRST/LAST` | Match the exact resolved native rules text, despite the command's “name” wording |
| `TRIGGER_AUTO_ORDER_RESET_ALL` | Clear all four native ordering sets |

The native pending-choice payload is a raw `AbilityView`, constructed by `CardsView(Collection<Ability>, Game)`. The Swing renderer later wraps its source card with an ability; that wrapper must not be assumed at the bridge. The bridge accepts the raw view (and compatible wrapped views), derives the exact first rule and visible `getSourceCard()` name, and replaces `{this}` as the native client does. Browser callers cannot submit arbitrary rules text, original IDs or native action enums. `TriggerOrderControl` carries command/session/game/player/decision identities, a fresh sequence, an allowlisted operation and an offered ability UUID. The .NET adapter checks its current owned offer; the bridge independently rechecks the living native decision. Bounded receipts prevent duplicate native submission. Uncertain transport never triggers automatic replay.

One-time first/last/bulk preferences remain through the current sequence of ordering dialogs. They are cleared at the next non-ordering player decision, before controls enable, while explicitly saved game-only named preferences are restored. Thus a target, mode, cost or optional question stops the shortcut and remains manual. Reversing a matching one-time policy or saving a game policy during an active one-time sequence requires an explicit reset, avoiding conflicting native sets. A game change clears game-only preferences; they are not silently restored across games.

The controls offer a contextual mouse menu and the same visible keyboard/click menu. Native placement is one decision at a time, so arbitrary drag permutations are unavailable; no fictitious reorder command is exposed. The owner-scoped reset lane must run only in the controlled human callback branch, never an opponent/QA callback. A focused regression covers that boundary.

Native RPC success establishes delivery only. Subsequent native views and decisions establish what happened. Unsupported or missing rule contracts retain the ordinary manual native choice rather than guessing a bulk action. See [StackValidation.md](StackValidation.md) for actual witnesses and remaining gaps.
