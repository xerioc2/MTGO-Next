# M4.0 league validation

M4.0 implements private Modern leagues, five-match locked-deck courses, independent ready checks, authoritative native results, cosmetic trophies, profiles/privacy and season standings. Validation is AI-executed through the portable player application, not a simulated competition fixture. Final-package upgrade/gameplay and all ten retained-workflow checks pass. Per-artifact evidence is separated below.

## Actual full courses

The C3 archive is `.local/portable/20261208T225019Z-4856fa/MTGO-Next-0.16.0-alpha.1-win-x64-portable.zip`, SHA-256 `0ef55c6628001139326893cc5b60189726592736c11f95ab9bf20e4fa8aa648c`. The passing run is `.local/m40-player-qa/2026-12-08T23-25-23-496Z/report.json`, bound to its fresh `courses-c3c-invocation.json` and exact archive. It ran **23:25:23 UTC December 8 through 00:00:19 UTC December 9** (December 8 in the owner's Chicago timezone), approximately **35 minutes of targeted feature acceptance**, not a multi-hour endurance campaign.

Seven independent persistent desktop accounts were enrolled; six played, while the seventh exercised outsider rejection. Every gameplay seat was a native human seat operated by the external AI harness. It imported actual saved decks, joined a private season, submitted/locked exact revisions, queued, accepted independent ready checks and opened the assigned matches. Native choices, lands, creatures, instants, mana, targets, priority, combat, mulligans and sideboarding passed through the real player controls.

**Nine distinct best-of-three native matches / 20 native games / 7,127 accepted visible-control decisions** filled two courses:

| Course | Final played record | Opponents | Completion / trophy |
| --- | --- | --- | --- |
| First account | **5–0** | Five distinct authenticated accounts | Complete after match five; exactly one cosmetic trophy |
| Second account | **1–4** | Five distinct authenticated accounts | Complete after match five despite four losses; no trophy |

The first shared match counts once in each participating course, so nine matches fill ten course slots. No byes, concessions, forced outcomes, browser winner claims or mock replay supply these results. Both two- and three-game native matches are present. All native game IDs and accepted result keys are distinct, and native per-game text remains bound to its game ID. Every observed hand projection contains only the controlled player's cards.

The strong deck is [Aggro Modern](Examples/M33/Aggro-Modern.txt). Five independent saved copies of the deliberately land-heavy [Slow Goblins](Examples/M40/SlowGoblins-Modern.txt) provide legal test opponents. This is authoritative outcome/flow evidence, not competitive deck balance, human usability or every-card certification.

## Persistence, awards and security

After two played matches, the actual server UI restarted the owned engine. All seven accounts signed in with their original IDs. Course IDs, locked private decks, accepted scores/history and membership remained exact; the first course then continued on a new engine generation. No active game was reconstructed.

At **4–0 / eight played game wins**, the course still had zero trophies. After its fifth native match, exactly one permanent award referenced its five result keys. The profile and league champions/standings showed it. A second server restart retained the trophy and completed history exactly. A confirmed, reasoned organizer void then retained the old native result, marked both affected completed courses corrected, revoked the dependent trophy and removed it from trophy totals. No replacement winner was entered. Award and revocation remain separate audit events.

Actual packaged negatives rejected outsider league/profile reads, non-organizer management, stale revisions, altered duplicate commands and a browser winner claim. Repeating the exact accepted ready/start request returned its receipt without creating another table. A native-invalid 40-card Modern deck was rejected with a visible explanation and no course. Other players received no submitted deck IDs/revisions or lists. Optional profile privacy hid course/history/trophy details through the profile endpoint; required league standings and competition awards remain available to admitted members.

The passing full-course run reports **zero page errors, zero request failures, zero ignored-input recoveries and zero uncertain-action replays**. Earlier failed runs are not included in those counts.

## Delivery candidate and component identity

The final C4 archive is `.local/portable/20261208T234532Z-4420e6/MTGO-Next-0.16.0-alpha.1-win-x64-portable.zip`, **660,558,529 bytes / 1311 runtime files**, SHA-256 `5212fa9a3b5ca4261bb6391bf90a96295062b2958a92433de78cf01f3cb2ccaa`. Its extracted folder is `.local/M40 D/5212fa9a3b5c/MTGO Next-win32-x64`.

Screenshot review found a nested league header inheriting the fixed application toolbar height. C4 corrects only scoped league header/directory styles. Hash comparison verifies **1,307 identical runtime files**, identical Electron shell, **57 identical bridge class/resource entries**, and identical JavaScript after removing the 20 component-style values. Backend, gateway, supervisor, JRE, native engine, player controls, league logic and security remain byte-identical to C3. This component evidence does not relabel C3's full-course run as a C4 run. C4 has its own UI, copied-history migration, native-match and retained-workflow acceptance purposes, recorded separately.

The external `m40-upgrade-qa.mjs` copied only the owned genuine test registry/keys into a fresh isolated final-package profile. Newly enrolled, independently authenticated members joined through the real private invitation. **Nine original native match records, six courses and the permanent revoked trophy remained exact**, including profile privacy. No result, score, account identity or native game was invented or restored. The final package completed a new **two-game best-of-three / 518 UI decisions**, then closed/relaunched that desktop using its protected remembered account. Its same private deck, accepted result and four remaining slots remained exact. The corrected season header measured **144 px**, ending **20 px** above the course; screenshot inspection confirms readable, separate sections. This C4 purpose has zero page errors.

## Focused automated checks

**215 .NET tests**, **165 frontend tests** and **17 native check programs** pass. Fifteen new .NET policy tests cover membership, private locked copies, stale/idempotent commands, independent ready checks, closest-record selection, rematch policy, exact five-match finalization, trophy uniqueness/restart, 3–2 completion, repeated-opponent ineligibility, interruption, cross-competition duplicates, correction/revocation, privacy, expiration and replaced sessions. Fake native scores in unit tests test policy only; they are not the full-course evidence above. Native history has a separate binding/prose-is-not-winner test. Frontend checks cover five slots, explicit saved revisions/readiness, access loss, private details and rejected navigation.

All ten retained purposes pass on C4:

| Workflow | Executed result |
| --- | --- |
| Private tournaments / public viewers | Three-player Swiss and four-player elimination complete: **five native matches/games / 1,170 decisions**; public-only five-second feed measured **5,022 ms**, distinct-game feature switching and revocation |
| Offline Modern | Complete three-game best-of-three / **507 decisions**, native computer won 2–1 |
| Local Commander | Two-player opening / **186 decisions**, actual command-zone cast; not a completed game |
| Guest multiplayer | Independent opening / **75 decisions**; this purpose did not witness a stack response |
| Sealed | Native M10 pool, invalid-deck rejection/manual Limited construction and **11 opening decisions** |
| Booster Draft | Four seats, **45 explicit picks / four game-opening decisions** |
| Pauper Cube | Four seats, **45 explicit picks / four game-opening decisions** |
| Media/preferences | **8 checks** |
| Saved-data upgrade | **4 checks / three preserved decks** |
| Ordinary executable | **3 checks**, no developer tools or QA launch flags |

Draft/Cube/Sealed opening purposes do not certify complete human Limited events. The first Commander shuffle did not reach its unchanged cast witness; its failed report remains separate from the fresh-shuffle pass. The final passing tournament purpose reports zero page errors; it preserves native history after server restart and keeps private hands unavailable. The corrected external watcher pacing allows normal native UI actions while waiting, rather than freezing every player behind a freshness gate.

The owner's **three original decks, 58 inventory rows and development database hash remain exactly unchanged** under read-only checks. Final shutdown finds **zero owned application processes and zero application listeners**, with no final forced cleanup; the earlier stopped setup's scoped cleanup remains separately disclosed. [Whitelisted machine evidence](Validation/M40-2026-12-08.json) and [seven artifact-labeled captures](Validation/M40/captures.json) bind these results to their immutable archives.

Initial production bundle: **657.50 kB**, retaining the original **500 kB warning budget**.

## Failed and stopped attempts

Two C2 setup runs toggled an already-open import disclosure closed. Both stopped before any course or native league assignment. A subsequent setup was intentionally stopped before the per-game-history correction; it also had zero courses/assignments. Inspector exits did not finish all of that stopped setup, so three exactly verified owned test main processes required forced cleanup. No unrelated process or owner match was targeted, and the cleanup audit is retained.

Earlier C3 runs completed one and three genuine matches respectively, then stopped at command-receipt waits during later matches. They remain partial evidence, not complete courses and not part of the passing run's totals. The harness gained request-level diagnostics and may synchronize only after proving a click sent no command request. An uncertain submitted command still stops without replay. The successful run did not need that recovery path, so the earlier timeout cause is not claimed to be proven. A scoped PowerShell quoting error in a harness edit was corrected; no application or data change resulted from it.

The first C4 retained tournament purpose completed Swiss and measured a **5,133 ms** public frame for its five-second delay, with hidden hands count-only and no commands. It later waited without receiving the second semifinal's feature frame. No mismatched/private frame was released. Source inspection found the external harness could advance that game's one priming action before both watcher games had attached. It now waits for both native views before taking a fresh, offered player UI action. The original failed purpose remains separate; production `GAME_INIT` freshness filtering and exact-game feature assertions are unchanged. The earlier absence of a frame is not claimed as a proven engine/projection defect.

## Availability and limits

- Modern private leagues, five matches, best of three, fixed native-validation/locked-deck policy. Additional formats, larger/public services and continuing multiple seasons under one stable league identity are separate work.
- Native structured draw/ambiguous early-quit ingress remains review-only. Disconnect, decline, no-show, drop and expiration do not award wins.
- Five distinct opponents are required for a trophy. Small-population rematches, ready/queue expiration, eligibility controls and some administrative branches have focused implementation/unit evidence; not every permutation is a separately completed desktop league.
- Basic repeated-account/rapid-match/new-admission/concession signals do not establish cheating or trigger automatic bans. Six colluding accounts are not prevented by a private enrollment system.
- Completed-course corrections become terminal corrected history and revoke dependent awards. No arbitrary winner edits, downstream reconstruction or game-memory recovery exists.
- Profile history is bounded to recent courses/matches; the initial preference editor is Modern only. Profile privacy does not hide required private-league results/awards. Waiting lobby membership can conservatively block queue admission.
- League tables have no spectator admission in this increment. Existing tournament public-only watching remains separate; private hands, spoiler-proof event-wide delay, human Limited, two-Windows transport and public deployment retain their earlier evidence gates.
- Artwork/redistribution and unsupported callback/card tiers remain as previously documented. No owner installation/debugging/manual playtesting, new payment system, push or publication occurred.

## Repeatable AI validation

Build with `scripts/Build-Portable.ps1`. Supply `--package-file` to the external Node/Playwright drivers; the descriptor contains the verified extracted `directory`, `archive`, `sha256`, `version` and main `executable`. Each driver rehashes the archive and removes developer tools from the launched application's PATH. Extract and launch the actual archive, not an unverified earlier staging folder.

`spikes/xmage/m40-leagues-qa.mjs` enrolls seven isolated profiles and executes the nine-match/two-course purpose. Preserve its fresh `.local/m40-player-current.json` pointer before another run. `m40-upgrade-qa.mjs --source-report=<that pointer>` copies only that owned passing history into an isolated profile and tests final-package migration, another native match and real desktop restart. `m40-regressions.mjs` runs the ten retained purposes sequentially, validating report start time and exact archive hash before accepting a pass. Run only one native server workflow at a time; never interrupt an unrelated table. An external runner crash without a fresh report is a failure, not permission to credit its previous pointer.

All strategies, diagnostic trace activation and automation remain under `spikes/xmage`, outside the shipped Player Mode. No fixture assigns native results or human gameplay responses in production. These commands are future AI-development instructions, not tasks assigned to the owner.
