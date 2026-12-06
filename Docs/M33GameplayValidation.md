# M3.3 — Gameplay validation

Local Windows x64 portable **0.9.0-alpha.1**: `.local/portable/20261206T211104Z-60731e/MTGO-Next-0.9.0-alpha.1-win-x64-portable.zip`, **393,271,071 bytes**, SHA-256 `7ac6ae8a1e4bd00186028ffa713c0a797f79fd1bc0bba9e34a3a80a2f35c669f`. Extract the complete ZIP and open **MTGO Next.exe**. No developer runtime is required. Nothing was pushed or published.

The [machine record](Validation/M33-2026-12-06.json) separates exact-artifact matches, earlier candidates, incomplete attempts and individual desktop flows. [Failed-attempt evidence](Validation/M33-CandidateFailures-2026-12-06.json) preserves failures. AI operated the actual extracted application. These are automated interaction/screenshot checks, not human usability, every-card certification, signing or clean-VM validation.

## Final artifact

Three different saved decks completed **8 games / 1,266 explicit player decisions** on the delivery ZIP, against explicit native computers. Each list was imported, saved, selected and validated by XMage; native match metadata supplies results. Temporary sideboarding preserved saved deck revisions. No player strategy or seeded scenario is packaged.

| Deck / native format | Games | UI decisions |
| --- | ---: | ---: |
| Aggro / Modern | 3 | 240 |
| Targeting / Modern | 2 | 473 |
| Artifacts / Vintage | 3 | 553 |

All six focused final desktop flows passed: collection (5 checks), real bridge recovery (3), security/lifecycle (8), local media (8), ordinary-profile upgrade (4) and ordinary launch (3). Four-player Commander opening/casting and M10 Sealed pool/manual-construction/opening passed on the delivery ZIP. Eight-seat Pauper Cube completed 45 explicit picks, manual construction, native validation, a separate saved copy and opening play; it was explicitly closed. These are **not complete 0.9 Commander games or Limited tournaments**. C4 separately completed 45 M10 Draft picks/construction/opening, while C2 completed two/four-player Commander games. Prior full Sealed/Draft/Cube events remain historical evidence.

## Broader representative coverage

The six archetypes are **15 completed games** across explicitly identified candidates and delivery checks, not six newly repeated delivery-artifact matches. [Importable example lists](Examples/M33/README.md) match the external QA decks. Latest complete evidence per archetype:

| Deck / native format | Games | UI decisions | Archive SHA prefix |
| --- | ---: | ---: | --- |
| Aggro / Modern | 3 | 240 | 7ac6ae8a1e4b |
| Control / Legacy | 2 | 247 | 5c5458093d63 |
| Combo / Modern | 3 | 828 | 5c5458093d63 |
| Mill / Modern | 2 | 368 | 5c5458093d63 |
| Graveyard / Legacy | 2 | 220 | 5c5458093d63 |
| Artifacts / Vintage | 3 | 553 | 7ac6ae8a1e4b |

Earlier C3 `d5f4038c00f0…` completed all six lists: 15 games / 2,718 decisions. C4 `5c5458093d63…` revalidated Aggro, Control, Combo, Mill and Graveyard: 11 games / 1,873 decisions. Its targeting run correctly failed the new readability assertion. C5 changes only collection/option content sizing from C4; native and backend contracts are unchanged. Exact sources remain in the machine record.

Observed C3 mechanics include two native Force of Will alternative-cost choices, Fact or Fiction piles, Counterspell/Control Magic, Thopter Foundry/Sword of the Meek/Ichor Wellspring/Chromatic Star nested payments, Ruin Crab/Millstone/Fractured Sanity/Startled Awake, and Putrid Imp/Stitcher's Supplier/Buried Alive/Animate Dead. Selected-card lists mean offered UI selections, not per-card resolution certification. Thopter/Sword does not certify an assembled infinite loop. Walking Ballista's inclusion does not certify a separate X-mana callback. Standard, Pioneer and Pauper retain earlier complete-match evidence and partial status.

## Native decisions and correction

Real Pithing Needle delivered **33,647 names**. Search `Forest` projected 13 offered matches in a window of 40, retaining the native decision ID without answering it. Selecting an offer submitted the retained exact native value. Arbitrary free-text card answers are not accepted. [Decision audit](M33DecisionCoverage.md) covers every pinned dialog family and explicit unsupported pauses.

A copied native-database metadata probe rejected the 252,073-byte compressed shape under the existing array guard, then round-tripped the same values uncompressed in 643,423 bytes. The probe omitted a live GameView; these are probe sizes. A pinned one-constructor source correction uses XMage's supported uncompressed callback option. Original jars, rules and serialization budgets (depth 128, 200,000 references/array entries, 16 MiB) remain unchanged. Controlled-human preferences are supplied through the verified native login contract, disabling automatic target/trigger/replacement/mana answers and skip preferences, including restored sessions. Computers keep their own native behavior.

Fireball supplied real GET_AMOUNT then PLAY_MANA. **GAME_PLAY_XMANA remains implemented but unobserved**; recursive installed-jar scanning found emitter references in four engine/event classes, without an installed card/cost caller. This is not proof about every reflective path/version. C3 targeting separately verified native target removal from one to zero, a GET_MULTI_AMOUNT vector `[2,1]`, and explicitly held priority with the spell still on the stack. Delivery targeting also verified native removal and two selected targets, with **4 readable buttons**, minimum height **50.984375 px**, no content overflow and no overlap.

A native observer's hand request was explicitly granted/rejected through the owned UI; the main rules decision remained unchanged. Delivery grant/revoke validation explicitly closed its owned table, without claiming a winner. No hand objects/names were logged by the observer. Revocation sent means RPC dispatch, not independently read-back permissions. Rollback voting has a constrained response contract; initiation/completion and client-management dialogs remain uncertified/unavailable.

## Collection, media and preservation

Final collection checks displayed **36 Lightning Bolt printings**, **86 px** compact rows and an inspector **362.8125 px** high near **269 px** from the top. One search-to-response sample was **41 ms**, not a general benchmark. Exact printing IDs survived actual HTML drag/drop, Ctrl+S, qualified export and cold restart (main three / side one). Escape closed inspection. Zero gameplay commands or external artwork requests were sent.

[Collection inspection](Images/M33/collection-inspection.png), [compact printings](Images/M33/compact-printings.png), [targeting](Images/M33/targeting.png), [native name search](Images/M33/native-name-search.png) and [four-player Commander](Images/M33/commander-four.png) are actual delivery captures. [Collection UX](M33CollectionUX.md) and [targeting UX](M33TargetingUX.md) describe scope and limitations.

Eight media checks passed, including local rasters/credits, exact printed faces, cold persistence, bounded eviction, clear/reset and fullscreen. Scryfall stays disabled. Ordinary upgrade preserved **three exact saved deck records / 58 inventory rows**, menu/table preferences and mock replay. Development database SHA-256 remains `c62335c519d6cf73ebe2dcb83ba53eda836e82873ffe84a665767f42e2f8e1e4`.

Ordinary launch had no QA/debug arguments or developer tools on child PATH; all five service ports were loopback-only and normal closure released them. Bridge recovery preserved the native engine/table/game/player under a fresh session generation, with **zero commands replayed** and a successful fresh action. Security/lifecycle checks retained authentication, ownership, Origin/Host guards, absent fault routes and owned process cleanup.

## Failures and remaining limits

- The pinned Legacy validator rejected Entomb as banned; the revised Putrid Imp list passed. The client did not rewrite legality.
- Early QA bookkeeping repeated nested Chromatic Star payment/cancellation; its fix is external to Player Mode. Earlier compressed name choices produced an uncertain timeout; reproduction and actual corrected naming gameplay establish the bounded delivery fix.
- C3 recovery failed while an extra post-connect preferences RPC was present. C4/C5 use UserData in the existing login contract and passed real recovery; the earlier failure's complete internal cause is not established. No uncertain action was replayed.
- Some gestures submitted zero HTTP commands during a disconnected guard or a pointer-down/up on a disabled button with no click. External QA makes a fresh gesture only with that recorded evidence, zero submissions and unchanged game/session/player/decision. Posted or uncertain commands are never retried. Earlier broader input anomalies are not all explained.
- Screenshot review caught inspector collapse and overlapping target rows after earlier position-only assertions passed. Delivery fixes preserve content sizing; strengthened desktop assertions fail C4 and pass C5. Other harness failures included accessible-label ambiguity, assertions before async rendering, rejected relative QA paths and a mistyped Cube product identifier. One Commander opening run ended without a cast after three human Mountain plays; its failed acceptance check remains separate from the fresh successful demonstration. Failed attempts remain failed.
- Individual format legality is absent from the pinned catalog; native whole-deck validation remains authoritative. Official ownership, remote humans, other seat counts/products/tournaments, management requests and universal card/decision coverage remain partial/unavailable. External artwork permission, signing, clean-Windows and human accessibility/usability gates remain outstanding.

## Build and repeatability

Passed **110 .NET tests, 92 frontend tests and 15 native programs**, production Angular build, self-contained .NET publishes, pinned Java compilation and Electron packaging. Frontend checks were repeated after the final sizing change; backend/native sources did not change. No endurance run was started. Remote MIT commit `5f7e5ab` was merged in `d2e54b7`, preserving the refreshed README. Project MIT, XMage/dependency notices and Magic artwork/IP constraints remain distinct.

AI reproduction uses `dotnet test --no-restore`, frontend `npm.cmd test -- --watch=false` / `npm.cmd run build`, `scripts/Test-XMageBridge.ps1` and `scripts/Build-Portable.ps1`. Extract and point the appropriate ignored package records at the exact artifact. External `m33-player.mjs` imports lists and clicks offers; the library/baseline/recovery/lifecycle/media scripts run focused checks. `scripts/Summarize-M33.mjs` publishes bounded evidence with exact hashes. The owner need not run developer commands or playtest.
