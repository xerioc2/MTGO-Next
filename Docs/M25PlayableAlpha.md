# M2.5 local playable alpha

Current bridge recovery and its limits are documented in [M2.6 session recovery](M26SessionRecovery.md); subsequent validation and the failed two-hour endurance target are in [Progress](Progress.md). The match workflow below remains supported.

MTGO Next can start and play a real best-of-three Modern match through Angular → .NET → the isolated Java bridge → XMage. XMage validates the submitted deck, supplies every gameplay decision, performs the rules processing and reports game/match results. The mock replay remains independent. This is a local alpha, not multiplayer deployment or an official MTGO connection.

## Launch and play

Requirements remain .NET 10, Node/npm, Java 21 and the prepared pinned XMage runtime. Follow the existing [preparation/provenance instructions](XMageIntegrationPlan.md) if the runtime has not been prepared. Runtime jars and downloaded source stay outside tracked application source.

From the repository root, use separate terminals:

```powershell
dotnet run --project src/MtgoNext.Host
```

```powershell
cd src/frontend
npm.cmd start
```

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/Run-LocalEngine.ps1 -Scenario play
```

Once all three services are ready:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/Open-Client.ps1
```

Open Match, select **XMage local spike**, select a saved deck and choose **XMage computer** or the explicitly identified practice opponent. Click **Validate deck and start match**. A rejected deck displays the native error. The initial `play` bridge is a lobby; there is deliberately no fabricated battlefield before the first native player view arrives.

The native computer plays both its own decisions and sideboarding. The practice opponent is a separate headless human session with a disclosed test policy: keep its opening hand, pass priority, discard when required and submit its own unchanged deck between games. It does not expose its private view. Both opponents use XMage for rules. Practice automation is not a production yield policy for the user.

Use the engine's mulligan/keep controls and subsequent bottom-card prompts. Click offered cards/targets or their decision buttons, pay mana using offered native abilities, select attackers/blockers and confirm using the supplied controls. Pass priority explicitly. Turn/phase/active player, native clock samples, stack and public zones remain visible. Unsupported decisions stop with an explanation instead of guessed responses.

Between games, edit **Mainboard** quantities in the sideboard panel. Its pool is the player's native match deck, including any earlier swaps. The remaining copies appear as sideboard quantities. Confirm submits a temporary native deck, never a library save. Invalid construction is rejected by XMage and opens a new decision for correction. Game 2/3 starts when the engine and both players are ready. Native scores and the final result are displayed. Expand **Deck library and new match** to start another match in the same process/session.

Confirm the checkbox before **Concede this game** or **Leave this match**. These controls are offered during a playing game; concession lets the native best-of-three match continue, whereas leaving quits the match. To close the entire isolated session, stop its supervisor with Ctrl+C. It closes only its owned bridge/server processes. `-UseExistingServer` deliberately leaves a borrowed local server running. There is no automatic restart or gameplay replay.

## Saved decks and card identity

The existing editor draft remains `.local/deck.json`. The multi-deck store is `.local/library.sqlite`. On its first use, valid legacy data is copied into a library deck with a stable UUID; the original remains intact and a byte-for-byte `.pre-library.bak` is created once. Existing library IDs, revisions and entries survive new application instances and the idempotent starter-deck seed.

The match panel can select/review saved library decks, import a new named list or save the current editor draft as a new library copy. Imports resolve against the local catalog; unknown names are rejected without creating an empty deck. The broader Scryfall catalog/virtualized library editor from M1.2 is still unfinished. The existing collection/editor workflow remains available.

The .NET host resolves saved printing IDs and revision before submission. The browser cannot supply an arbitrary native deck through a match command. Explicit real set/collector identities require the same implemented XMage printing; a mismatch fails. Existing placeholder/unqualified catalog cards resolve by exact native card name, preferring M10, then 10E, then a deterministic set-code order. This mapping affects the temporary engine deck only. Unsupported names/printings are errors; saved decks are never silently rewritten. A Scryfall entry alone does not establish engine support.

Only **Modern, Two Player Duel, London mulligan, first to two wins** is exposed in this alpha. The actual native deck validator checks construction and format legality at joining and sideboarding. The adapter imposes transport bounds (100 printing entries, 250 total cards, bounded JSON), not substitute Magic rules. The bridge advertises the format and computer opponent only if its connected server reports those capabilities.

## Exact decks exercised

Both seats initially receive the same submitted list. The native computer may subsequently choose its own sideboard configuration.

**Modern red starter — 60 main / 15 side**

| Mainboard quantity | Card |
| ---: | --- |
| 24 | Mountain |
| 4 each | Raging Goblin; Goblin Piker; Hill Giant; Lightning Bolt; Shock; Lava Axe; Volcanic Hammer; Incinerate; Spark Elemental |

| Sideboard quantity | Card |
| ---: | --- |
| 7 | Mountain |
| 4 | Shatter |
| 4 | Goblin Balloon Brigade |

The browser test moves one Hill Giant out and one Goblin Balloon Brigade in between games when available. Later rounds start with that temporary configuration. The saved starter retains its original quantities and revision. Exact engine-resolved printing rows are captured by the current full-match driver in the local evidence and summarized in the checked-in validation record.

The long-game list is **60 Mountain, no sideboard**. It builds at least 36 real permanents, reaches a 1,000-entry retained log and ends games by explicit UI concessions. It is a state/log stress check, not a combat strategy test. Negative lists are 20 Mountain; 55 Mountain + 5 Lightning Bolt; and 60 Mountain with 16 Mountain in the sideboard. XMage rejects all three for the corresponding construction error.

## Verification and limits

Full matches were browser-automated through actual Angular controls, not manually played or simulated. Verified outcomes include 2–0 against the passing practice seat, 2–1 after a Game 1 concession, and a complete match against the native computer. Games include natural wins/losses, combat, instant/sorcery targeting and resolution, manual priority, London bottoming, sideboarding and new matches without restarting the application. See [executed evidence](Validation/XMage-M25-2026-12-03.json), [lifecycle](M25MatchLifecycle.md) and [reliability](M25SessionReliability.md).

Repeat full matches with the API and Angular running against **isolated** validation storage and no existing bridge:

```powershell
dotnet run --project src/MtgoNext.Host -- --DeckPath C:/Users/xerio/mtgo2.0/.local/smoke/m25-deck.json --LibraryPath C:/Users/xerio/mtgo2.0/.local/smoke/m25-library.sqlite
# In another terminal; omit -UseExistingServer to own a new server too:
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/Test-M25.ps1 -UseExistingServer
```

The suite adds test decks to that library, captures local screenshots/JSON and cleans its owned bridge. Runtime failures do not reset saved data. `scripts/Measure-Alpha.ps1` samples process memory/handles/threads. `m25-reliability.mjs` separately exercises sideboard rejection, an explicitly coordinated API restart/lost receipt and an owned hard bridge interruption; these are destructive to the selected local test session and require the documented test setup.

The source checkpoint is `.local/checkpoints/M24-20261204-034912.zip`: 146 files, SHA-256 `646D4C13B211DDC1BEDB7EFCC114B0F076288D57E672BEE840970071E30EFF7D`, with a per-file manifest. No commit/push or runtime-source import was performed. XMage remains **1.4.63-V2, build 2026-11-17 17:59**; inspected source revision is `3094d3759325641498c084f912e33b2149e65143`. The archive's exact binary Git commit remains unverified, as documented in M2.4. Existing licensing/artwork/dependency limitations remain; artwork is original placeholder CSS.

This certifies the exercised Modern lists and decision paths, not every implemented card or advanced Magic interaction. Native restoration has a successful isolated probe, but bridge-process restoration is not enabled in the application. Engine-process termination loses the active match. There is no public remoting, remote opponent pairing, match persistence, tournament support, durable receipt ledger or automatic yield policy. Competitive stop/yield semantics, uncommon decisions, accessibility and longer/higher-density soaks remain future work. Angular DOM rendering remains appropriate for the measured alpha.
