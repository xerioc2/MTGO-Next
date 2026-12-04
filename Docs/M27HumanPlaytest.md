# M2.7 owner human-playtest package

**Human testing has not been performed.** This package is ready for a supervised diagnostic session; extended uninterrupted play is not approved by the failed endurance evidence. The missing native mana/priority delivery boundary remains unresolved. Automated browser tests and agent inspection are recorded separately in [validation](M27EnduranceValidation.md).

## Session setup

Record participant, local date/time, application checkpoint, engine build, deck ID/revision, opponent, viewport/zoom, input device and accessibility needs. The verified engine is `1.4.63-V2 (build: 2026-11-17 17:59)`; its binary Git revision is unverified. Use original placeholder artwork and local-only services.

If services are already running, use them. Otherwise, from separate repository-root terminals:

```powershell
dotnet run --project src/MtgoNext.Host
```

```powershell
Set-Location src/frontend
npm.cmd start
```

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/Run-LocalEngine.ps1 -Scenario play
```

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/Open-Client.ps1
```

Normal play uses bounded managed recovery; test controls stay off. Re-pair after a backend restart. Use an existing **Modern red starter** saved deck for the first session. For diagnostic tracing, follow [decision delivery](M27DecisionDelivery.md); do not copy private capability/recovery files into a report. Normal saved deck paths remain separate from isolated validation storage.

## Checklist for the owner

Mark each result **pass / issue / not performed**, with elapsed time and observations. All items below are currently **not performed by a human**.

- [ ] Launch and pair. Identify the engine connection and distinguish the mock source from actual XMage.
- [ ] Open Match, select XMage, review the saved deck name/revision and native-computer opponent. Validate and start the match; inspect any deck error.
- [ ] Identify active player, priority holder, turn/phase, life and clocks without consulting a developer.
- [ ] Keep or mulligan an opening hand. If mulliganing, bottom exactly the native-required cards and confirm the resulting hand.
- [ ] Play an offered land. Inspect its tapped state and public log; do not infer an unoffered action.
- [ ] Inspect a creature, cast it and pay its colored/generic cost using offered sources. Observe the remaining cost after each payment and the resulting stack/battlefield.
- [ ] Inspect with hover/focus; pin and close a card; use Escape. Check mana cost, rules and power/toughness at the chosen scale.
- [ ] Cast an instant, select a creature/player offered by the engine, and check target/selection feedback. Complete or cancel only when offered.
- [ ] Respond to a nonempty stack, then explicitly pass priority. Verify the public result and log; confirm no automatic yield occurs.
- [ ] Hold priority while inspecting. Confirm inspection/navigation does not submit a game action.
- [ ] Declare attackers, identify defenders, assign blockers when offered, finish selection and confirm any native combat amounts.
- [ ] Review the game log and public graveyard/exile. Check that opponent hand identities remain hidden.
- [ ] During a routine SSE reconnect, check that controls disable and return only after current state arrives. Record any cancelled click or confusing feedback.
- [ ] Between games, review native main/side totals, make an allowed temporary swap or keep the list, and confirm. Verify the saved library deck is unchanged.
- [ ] Finish a complete match. Check native scores/result and distinguish game concession from leaving the match.
- [ ] Start a second match with the saved deck and verify a fresh game, hand and result history.

If a submitted outcome is uncertain, synchronize and inspect current state; do not repeat the action automatically. Use **Recover session** only when offered in normal managed mode. Recovery can cancel an unfinished cast, rotates public tickets and must obtain a new engine decision. Engine restart loses the match. The protected immediate recovery window is 120 seconds, not durable persistence. Record a stall and stop the test if fresh native decisions do not return.

## Interaction costs to assess

These are **accepted command activations from actual automated Modern-game records**, not human click measurements. Navigation, scrolling, choice-field edits and additional priority windows are excluded. Count those separately during the human test.

| Observed action | Accepted control activations |
| --- | ---: |
| Play Mountain | 1 |
| Cast Raging Goblin and pay with Mountain | 2, then a separate explicit priority pass |
| Cast Goblin Piker and pay colored + generic | 3, then a separate explicit priority pass |
| Cast Shock, choose a player and pay | 3, then a separate explicit priority pass |
| Pass one native priority window | 1 |
| Confirm one combat amount prompt | 1 confirmation plus editing supplied amount fields |
| Inspect / pin / close | 0 gameplay commands; human pointer/keyboard costs unmeasured |

Do not combine repeated native priority windows into an automatic pass. Record whether a player understands why each source, target, amount and confirmation is required. The harness's guarded DOM activation fixes automated gesture cancellation; it is not evidence that human interaction is satisfactory.

| Usability question | Current human evidence | Record during session |
| --- | --- | --- |
| Prompt wording and remaining mana | Not performed | Exact visible wording, expected action, hesitation/errors |
| Card readability and inspection | Not performed | Zoom/scale, text read incorrectly, pin/focus discovery |
| Turn and priority ownership | Not performed | Whether the player identifies both before acting |
| Target/combat feedback | Not performed | Mis-selections, relationship clarity, amount edits |
| Reconnect/uncertainty feedback | Not performed | Disabled interval, lost gesture, whether outcome is understood |
| Battlefield/layout density | Not performed | Scrolls, overlap, offscreen controls and permanent count |
| Keyboard, touch and accessibility | Not performed | Device/task, focus route, labels and blocker details |

For each issue record task, expected/observed behavior, public game/decision/revision IDs, screenshot containing only that viewer's authorized state, severity and reproduction steps. Record actual click/key/scroll counts and time separately from gameplay command counts. Keep secrets and hidden opponent identities out of attachments.

No additional production UX redesign was made without human evidence. Angular DOM rendering, .NET, explicit priority, mock workflows and existing inspection/selection controls remain. The next gate is an evidence-supported native delivery correction and a fresh 120-minute pass, followed by this owner-executed review; competitive or unsupervised reliability remains uncertified.
