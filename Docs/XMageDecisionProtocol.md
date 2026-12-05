# XMage decision protocol v1

The [0.4.0 alpha](MultiFormatAlpha.md) adds optional `groups` to a decision: at most two `{id,label,cards}` groups for the native `pile` category, with exact `pile:1` / `pile:2` offered actions and whitelisted `choice`-zone cards. Hidden identities remain redacted, and groups are cleared when the decision closes. These actions map to the native first/second-pile boolean response; individual pile cards do not become legal actions. The separate native `GAME_PLAY_XMANA` uses the existing mana/boolean envelope, including explicit confirm true and cancel false. Announcing X with `GAME_GET_AMOUNT` is separately tracked. `MatchInfo.format` and `MatchControl.format` are additive fields defaulting to Modern for older clients/recovery metadata. Protocol version and command ownership/revision/idempotency checks are unchanged.

M2.4 adds verified current-target removal actions and visible inspection metadata without changing the command envelope or version. [Rules coverage](M24RulesCoverage.md) supersedes earlier unsupported/uncertified notes for the specifically tested combat, multi-target and replacement scenarios.

M2.2 preserves this schema while adding [authenticated application transport](M22TransportSecurity.md) and [native heartbeat/owned lifecycle management](XMageSessionLifecycle.md). Both effective native invokers now enforce one attempt; late failures cannot undo terminal decision status. A browser's expired backend cookie requires re-pairing and never triggers command replay.

Implemented in M2.1. The application contract is in `MtgoNext.Domain/Contracts.cs`; Java's `DecisionProtocol` correlates engine queries. Existing mock snapshots and commands remain compatible through an optional `engine` property. The `/api/xmage` routes require that property; the mock routes do not.

## Snapshot contract

Every message is a complete immutable `GameSnapshot`. Its existing `gameId`, `sequence`, cards, zones and actions remain. An XMage snapshot also has:

```text
engine:
  protocolVersion: 1
  sessionId: public, random per-launch UUID (not the authentication token)
  playerId: viewer's actual XMage player UUID
  decision: null or
    id: opaque bridge-generated UUID
    category: priority | target | question | mana | ability |
              triggerOrder | attackers | blockers | unsupported
    status: open | submitted | completed | unsupported |
            disconnected | failed | unknown
    revision: exactly the containing snapshot.sequence
    minSelections: 1
    maxSelections: 1
    optional: whether this target query explicitly permits skipping
    choices: [{ id, label }] — same response IDs as snapshot.actions
    selectableObjects: [authorized UUIDs, including player/ability IDs]
  submission: null or
    commandId, decisionId
    status: queued | sent | callbackObserved | failed | unknown
    engineAcceptance: unconfirmed
    observedRevision: null or a later full-view revision
```

Version 1 accepts **one offered response per query**, not an arbitrary bulk selection. Hence min/max are one even when answering an optional query: skipping is a separate offered Boolean response. XMage's multi-target and combat workflows can issue successive queries. This contract does not pretend to describe the total number of targets for an entire spell. Array/range/pile/permutation answers require a later protocol extension.

`optional` describes the native target query's `required` flag. A mandatory Boolean question can still represent an optional game effect: Soul's Attendant is answered Yes or No. It cannot be left unanswered. Labels are text, rendered with interpolation; no engine HTML is inserted into the DOM.

Only an `open` decision has choices/actions. Submitted, disconnected, failed, unknown and unsupported decisions cannot execute. A new query gets a new UUID, including a repeated engine prompt after an invalid response. The previous ticket is consumed and cannot be reused. `completed` is also used when the engine ends the game. Replacing a ticket does not assert that its associated spell resolved successfully.

## Commands and validation

Commands retain the existing fields and add:

```json
{
  "engine": {
    "protocolVersion": 1,
    "sessionId": "the snapshot's public session ID",
    "playerId": "the snapshot's acting player ID",
    "decisionId": "the current decision ID"
  }
}
```

The other required fields are `id` (nonzero UUID), `gameId`, `expectedSequence`, `actionId` and `choices`. In v1, `choices` must be empty; `actionId` selects one entry in the supplied decision choices. The browser never specifies a Java method, arbitrary UUID response, ability object, mana operation or serialized engine object. The bridge's private allowlist maps the offered identifier to the exact verified `SessionImpl` response.

.NET checks protocol/session/player context and validates projections. Java independently checks authentication, exact command/context fields, integer revisions, game, player, session, decision ID, open status and offered response. Both paths reject wrong ownership; stale or fabricated commands do not advance the engine. A bridge session owns one game; switching to a different game requires a new bridge session.

The same command UUID and payload return the original cached receipt, without a second engine call. Changing that UUID's payload is rejected. Using a **new** command UUID with an already-consumed decision is also rejected, even with the latest sequence. Receipts are limited to 256 entries and are not durable. Evicted command IDs do not bypass the decision check.

## Transport success is not engine acceptance

1. `accepted: true` in the HTTP receipt means the bridge validated and queued the response. Its snapshot contains `submission.status = queued`. No card movement is manufactured.
2. `sent` means the remoting submission returned successfully. This is not proof of Magic legality or resolution.
3. `callbackObserved` means a later player-specific engine view was observed. `observedRevision` correlates that view to the last submitted ticket. Only the engine-supplied view establishes card, life, priority and stack state.
4. A failed RPC produces `failed`. Fifteen seconds without a later view produces `unknown` and disables that ticket. There is no automatic action retry. A late RPC return cannot change unknown into sent; a later engine view may recover the view normally.

XMage does not echo an application command ID or expose a durable decision ID. The bridge creates a random ID per blocking query and uses independent native callback watermarks. **`callbackObserved` is correlation, not a universal engine acceptance or action-completion event.** An informational view or engine re-prompt may follow a response. Therefore `engineAcceptance` remains `unconfirmed`; consumers must inspect actual authoritative state and subsequent queries. Network uncertainty is never converted into a fabricated success or a silently replayed action.

## Verified upstream mappings

Source inspection is pinned to [3094d3759325641498c084f912e33b2149e65143](https://github.com/magefree/mage/tree/3094d3759325641498c084f912e33b2149e65143). Runtime compilation uses the separately pinned 1.4.63-V2 archive described in M2XMage.md.

| Native contract | v1 mapping | Verification |
| --- | --- | --- |
| `GAME_SELECT`, `GameView.getCanPlayObjects()` | priority candidates + Boolean pass | Real game/browser |
| `GAME_TARGET`, `GameClientMessage.getTargets()` | only offered UUIDs; optional skip only when `!isFlag()` | Real multi-candidate Bolt target |
| `GAME_PLAY_MANA` | upstream clickable objects + cancel Boolean | Real red and white mana payments |
| `GAME_ASK` | native Yes/No answers | Real mulligan and optional trigger accept/decline |
| `GAME_TARGET` for `PICK_ABILITY` | `CardsView` ability IDs when target set is null | Real distinct trigger ordering |
| `GAME_SELECT` combat options | `Constants.Option.POSSIBLE_ATTACKERS` / `POSSIBLE_BLOCKERS`, plus finish | Real empty declarations and selected blocker |
| `GAME_CHOOSE_ABILITY` | `AbilityPickerView.getChoices()` UUIDs and labels | M2.3 real Mox casting and Shivan Reef ability selection |

[GameController](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Server/src/main/java/mage/server/game/GameController.java) distinguishes ordinary target sets from ability-selection `CardsView`. [HumanPlayer](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Server.Plugins/Mage.Player.Human/src/mage/player/human/HumanPlayer.java) verifies payments, trigger selection, attacker/blocker declarations and responses. These are upstream rules, not implementations in C# or TypeScript.

Upstream playable-object hints are clickable candidates, not a guarantee that each click completes a cost. M2.3 extends floating-pool selection, X amounts, choices and damage vectors as described below. Unsupported callbacks get a new, inactive ticket and a visible native-method limitation; they never inherit a previous prompt's available actions.

## Ordering and recovery

Native callbacks may arrive out of order. `CallbackOrder` keeps independent watermarks for views and queries, plus bounded recent event deduplication. A newer informational view cannot suppress the engine's pending query. An older view cannot roll cards backward; an older query cannot replace a newer query. Late public game-chat events are retained rather than discarded by a global watermark. Log delivery order is not a persistent canonical engine chronology.

The bridge serializes snapshot generation and command consumption under one lock, increments its own revision and atomically registers SSE subscribers with their initial full snapshot. One-slot queues drop superseded full snapshots. .NET caches newer revisions, rejects foreign/retired sessions and unexpected game changes, and does not forward older states in SSE. Angular rejects reordered frames and retired sessions; source changes close and invalidate old streams.

SSE reconnect and Full snapshot recover the **view**, without replaying commands. Browser reconnect was tested end-to-end. Actual server loss was also tested: the peer marks itself lost independently of the remoting client's socket flag, invalidates decisions and publishes disconnected state. Reopening SSE cannot label that engine session connected. Restoring a Java session after bridge/server loss has not been implemented or certified; restart the bridge/game instead. No game continuation or reconnect claim is made beyond the tested view recovery.

## M2.3 additive v1 decisions

The command envelope and security/lifecycle semantics above are unchanged. Legacy Boolean/UUID responses still require an empty `choices` array. New string/key choices use opaque `choice:<index>` action IDs: only the bridge retains the native string/key. Empty-string cancellation exists only for an optional native Choice. Native ordering-preference prefixes are never synthesized.

`GAME_GET_AMOUNT` and `GAME_GET_MULTI_AMOUNT` publish category `amount`, optional `amounts: [{label,min,max}, ...]`, `totalMin`, and `totalMax`. The offered action `amount` requires exactly one canonical decimal string per row in `GameCommand.choices`. Example: `["3","1"]`. The bridge rejects non-string numbers, decimals, leading zeros, overflows, wrong cardinality and invalid row/total bounds before consuming the decision. Maximum 128 rows. It invokes the installed engine's `MultiAmountType.isGoodValues`; vector encoding uses spaces and is round-tripped through `parseAnswer`. Scalar replies call `SessionImpl.sendPlayerInteger`; vectors call `sendPlayerString`. These are answer-shape checks, not damage or cost calculations. Native Boolean cancel is offered only when `canCancel` is true for the multi-amount callback. Legacy `GAME_PLAY_XMANA` remains unsupported; verified Fireball uses `GAME_GET_AMOUNT`.

During `GAME_PLAY_MANA`, positive counts from the viewer's own `ManaPoolView` produce offered `mana:<type>` actions. They call `sendPlayerManaType(gameId, boundOwnPlayerId, nativeType)`. This unlocks a color in HumanPlayer; the engine alone decides whether it pays a remaining cost. No arbitrary enum, player ID or Java method name is accepted from the browser.

`selectedObjects` copies the native target callback's `chosenTargets` UUIDs for selected-target feedback. Public `combat` groups contain attacker/blocker UUIDs, defender UUID and blocked status from `CombatGroupView`. Card power/toughness and damage are projected explicitly; hidden identities and characteristics are redacted. Exile comes only from the authorized `GameView.getExile()`; its entries use empty owner/controller IDs because that view does not provide stable ownership. No opponent-hand, library, looked-at or harness view is serialized.

[Coverage and executed scenarios](M23DecisionCoverage.md) distinguish verified gameplay from generic transport support and remaining gaps. Numeric input and highlights do not mutate immutable snapshots. A receipt remains submission acknowledgement, never a fabricated gameplay result.

## M2.4 verified extensions

- A target callback's `chosenTargets` UUIDs can produce `remove:<uuid>` actions. The verified HumanPlayer target loops remove a chosen UUID before checking new target candidates. Each action maps to a stored native UUID reply; browser values are never parsed as an arbitrary target. Current ownership, revision, decision, payload and duplicate checks apply unchanged. Completion appears only when the native required flag permits it. No cross-slot undo or universal spell abort is claimed.
- `GAME_CHOOSE_CHOICE` now presents `Choice.getMessage()` instead of a generic missing-message fallback. Required replacement choices use the existing `choice:<index>` IDs, labels and private native keys. Two competing zone-replacement branches were verified in real games; no replacement algorithm or automatic ordering preference was added.
- Visible cards optionally include `manaCost`, `typeLine`, `rules`, `types`, `counters` and `attachedTo`. Java projects these explicit fields from the authorized view, strips formatting to plain text and redacts inspection data for hidden cards. .NET rejects hidden characteristics/inspection metadata; Angular renders text and derives inspection from its latest visible snapshot. No engine objects or Java serialization enter browser transport.
- Native `GAME_GET_MULTI_AMOUNT` already represents the tested combat and Rolling Thunder vectors. Its bounds/range, not local lethal-damage calculations, constrain the response. The installed engine may assign trample remainder itself; no frontend ordering or allocation step is invented when it does not request one.

Target candidate sets and `chosenTargets` do not expose universal global slot/min/max/history. `GameClientMessage.getMin()/getMax()` belong to amount constructors, not generic target queries. The UI displays the native prompt and current-group selections/required status; it does not treat response cardinality as total target cardinality or infer remaining targets from card rules text. See [exact limitations and smallest extension](M24RulesCoverage.md).
