# M4.1 validation

## Delivery candidate

**0.17.0-alpha.1**, Windows x64 portable client/server, candidate E. Archive SHA-256: `80b7d2c49911f309eb6c73e02e59b396679e32a5b56a25cbda40850daa122b3e`; **660,587,226 bytes / 1,311 runtime files**. Local archive: `.local/portable/20261209T014913Z-50e426/MTGO-Next-0.17.0-alpha.1-win-x64-portable.zip`. Extracted validation installation: `.local/M41 E/80b7d2c49911/MTGO Next-win32-x64`.

The bundled application launches with developer-tool paths removed, using its existing Angular/.NET/Java architecture and pinned XMage 1.4.63-V2 distribution. The source-inspection revision remains `3094d3759325641498c084f912e33b2149e65143`; binary Git provenance is still unverified. Runtime notices/pins, serialization correction, local-only defaults and disabled remote artwork remain unchanged.

## Completed native courses on candidate E

The external AI harness operated seven independent account desktops, six native Human seats and one outsider on a single Windows computer. From **01:53:25 to 02:31:40 UTC, December 9** (December 8 in America/Chicago), it completed **14 native best-of-three matches / 28 games / 8,470 accepted visible UI decisions**. No concessions, scripted game outcomes or client-submitted result claims produced these records.

| Format / season policy | Completed records | Distinct opponents | Awards before correction |
|---|---|---|---|
| Legacy / competitive | 5–0 and 2–3 | Five per course | Exactly one competitive trophy |
| Pauper / casual | 5–0 and 0–5 | One per course | Two casual finisher badges; zero competitive trophies |

One shared Legacy match contributes once to each participating course; nine matches fill ten course slots. Four further Legacy courses retain their played records and explicitly expire unused slots on closure. Five Pauper matches fill both casual courses. The fixture lists are deliberately unequal test decks, not competitive balance certification: [aggressive Legacy submission](Examples/M33/Aggro-Modern.txt), [land-heavy opponents](Examples/M40/SlowGoblins-Modern.txt), [Pauper red](Examples/M41/Pauper-Red.txt) and [basic lands](Examples/M41/Basic-Lands.txt). Native validation, exact printing resolution and human-seat game processing remain XMage's responsibility.

Executed checks include native rejection of invalid 40-card lists, private deck-ID isolation, denied outsider reads, independent queue/ready controls, exact ready-command idempotency, no competitive rematch offer, no early trophy at 4–0, all three desktop leaderboard views and real format/status/season selection. Every observed hand projection contained only the controlled player's hand. One locally ignored input was resynchronized only after proving **zero command POSTs**; no submitted uncertain action was replayed. There were no frontend page errors.

## Seasons, records and correction

Legacy closed and archived with a canonical champion/leaderboard. The next season reused its logical league identity/membership and passed **Planned → Registration → Active** through the actual organizer controls. No course or queue transferred. Editing the owned saved deck created revision 2 for a new course; the archived submission retained revision 1. The new unplayed course was explicitly withdrawn without an outcome. Pauper's completed casual season also closed and archived.

An actual private-server restart preserved all account IDs, locked submissions, native match history, trophies/badges, archive revisions, standings and champions exactly. No Java game memory was restored. The account profile showed both formats, seasonal finishes, one competitive career trophy and a casual badge.

A confirmed, reasoned organizer void then corrected an actually played archived Legacy result. Its native evidence/claim keys remained; the competitive trophy was revoked, the two affected completed courses became corrected history, and archive revision advanced **1 → 2**. Career trophy total changed **1 → 0**. Standings/champion were recalculated from remaining results; the Pauper badge and successor records stayed intact. The actual season selector reopened the corrected archive.

## Additional constructed format checks

The same final archive passed native-invalid-size rejection, native-valid enrollment, independent private matching/readiness, actual best-of-three gameplay, three leaderboard views and explicit closure/archival for **Standard, Pioneer, Modern and Vintage**. Each played one complete two-game match: **four matches / eight games / 2,652 accepted UI decisions**. There were zero frontend page errors, ignored-input recoveries or uncertain replays. These are targeted matches, not five-match-course certification for those four formats.

The submissions use the existing [Standard](Examples/Constructed/Standard.txt), [Pioneer](Examples/Constructed/Pioneer.txt), [Modern red](Examples/M33/Aggro-Modern.txt) and [Vintage](Examples/Constructed/Vintage.txt) lists against a separately imported legal basic-land list. Pioneer exercised native spell/ability selection, including Adventure; Vintage exposed native coin-flip decisions. This is representative manual-interaction evidence, not every-card support.

## Migration and desktop relaunch

A copied genuine M4.0 C3 registry (`0ef55c6628001139326893cc5b60189726592736c11f95ab9bf20e4fa8aa648c`) retained **nine native match records, six course records, one revoked trophy and profile privacy**. Every original field in those courses/results/awards remained exact; only additive M4.1 season/legality attribution was introduced. The original selector became the stable logical league ID, and legacy runtime compatibility was verified without revalidating old results.

Two newly enrolled accounts joined that migrated Modern season, submitted their own decks and completed a real best-of-three: **two games / 500 UI decisions**. The actual desktop then closed and relaunched, recovering the same protected persistent account, exact locked course, completed match and four remaining slots. No old Java game was reconstructed. Zero page errors, ignored-input recoveries or uncertain replays occurred in the passing migration run.

The first migration probe preserved/admitted the data but saw no offer in its short approximately 12-second polling window. No game or outcome was created. A bounded 40-second wait with less aggressive polling and explicit window focus passed. The original scheduling cause remains unproven; it is not labeled an engine defect. The legacy-migration unit check was strengthened to require a post-reload match offer, and the full 230-test suite passed again.

## Change-scoped regression selection

The owner's testing-efficiency directive now governs remaining and subsequent work; see [workflow](DevelopmentWorkflow.md). Full league courses were appropriate for changed format admission, season lifecycle, persistence, awards and corrections. Full tournament checks already ran for the shared competition boundary and will not become a universal UI gate. Unchanged formats use focused regressions.

Nine packaged regression purposes passed. These are per-purpose gates, not full Commander/Limited-event certification.

| Purpose | Executed evidence |
|---|---|
| Tournaments | Complete Swiss/elimination, five native games / 1,220 decisions; public watcher, delay/switch/revoke and restart history |
| Offline | Complete native-AI Modern match, two games / 299 decisions |
| Commander | Two-seat native opening and command-zone cast / 130 decisions; not a full game |
| Guest multiplayer | 144 decisions, witnessed spell response and healthy stream renewal; focused opening, not full match |
| Sealed | Private pool, invalid-deck/manual editor and four opening decisions |
| Draft | Four-seat M10 workflow, 45 explicit native picks and 12 opening decisions; not complete tournament |
| Media | Eight local-art/playmat/preferences checks |
| Saved-data upgrade | Four checks, three decks preserved |
| Ordinary launch | Three checks, normal packaged executable without developer tools/QA launch flags |

The final read-only preservation check confirms **three exact original saved decks, 58 exact inventory rows and unchanged development-database SHA-256**. Final audit: **zero owned application processes, zero reserved application listeners, zero forced process kills**. No push, publication, public listener or firewall change occurred.

Machine evidence: [whitelisted report](Validation/M41-2026-12-08.json), [nine redacted capture identities](Validation/M41/captures.json). Raw accounts, tokens, invitations, deck lists and player projections stay in owned local test storage.

The Draft check completed just as the directive arrived. The newly started **Cube** run was intentionally closed; it is **deferred, not passed or an unexplained product failure**. Cube decisions/lifecycle were unchanged in M4.1; existing M4.0 artifact evidence and current native contracts remain applicable with their original hashes. No replacement full Cube/event run was started. Extended endurance, physical two-Windows/LAN/firewall work and public hosting are intentionally deferred.

Format selection does not imply every-card support, a complete competitive course in each format, current paper legality or human usability certification.

The final-archive tournament regression passed complete three-player Swiss and four-player elimination events: **five native games / 1,220 UI decisions**. The independent public-only watcher displayed two public cards after **5,125 ms** for a configured five-second delay, count-only hands, no player commands, different-game feature switching and revocation. Completed event history survived an actual server restart. This retains the existing community tournament policy; league trophies never use tournament byes.

An earlier tournament attempt completed Swiss, then stopped during an unconfirmed second elimination join. No uncertain start was repeated and no winner was fabricated. Native error logs gave no explanatory error; the cause remains unproven. A fresh server completed the unchanged tournament acceptance criteria. The stopped attempt is retained separately, not added to passing-event totals.

## Build and targeted tests

**230 .NET tests / 171 frontend tests / 18 native programs pass.** These include season idempotency/rollover, concurrent fifth-result delivery and trophy uniqueness, archived correction/rank/champion recalculation, unauthorized administration, cross-season isolation, repeat policy, legality changes, old-registry migration and profile privacy. Native checks execute all six installed validators against legal/invalid decks and inspect deterministic effective set metadata. Fake unit-test scores are policy tests, not gameplay evidence.

The production frontend build passes with an initial bundle of **673.48 kB**, exceeding the unchanged **500 kB warning budget**. Native compilation retains the pre-existing test-only `Unsafe` warnings. No limits or tests were weakened.

## Earlier attempts, kept separate

The new native-validator check initially lacked an initialized card database; an isolated copy of the owned native database corrected its working environment. The final calendar-aware helper subsequently passed all 18 programs.

Pre-game rollover probes first used a nonexistent deck button, then raced the selected-deck load. They awarded no native results. The external harness now selects the saved-deck dropdown, waits for its exact loaded name and focuses the owned window. A repeated short setup passed the complete lifecycle and deck-revision check without inventing outcomes.

Candidate C completed two native Legacy matches before being deliberately stopped to correct stale private-directory names after access loss. The server desktop exited gracefully; the inspector wait timed out, but the PID and all reserved listeners were subsequently absent. No forced kill or outcome fabrication followed. Those partial results are not candidate E full-course evidence. Candidate D was superseded before gameplay; E also clears the inaccessible saved selection so an authorized account can choose its own seasons again.

Candidate A (`0f705ee39b1c378b1846175568a5e8000207e474b3416201374082af1c963399`) completed a genuine Modern best-of-three through the packaged UI: two native games and 673 accepted player decisions. This is a smoke match, not a completed course. A later candidate adds the engine-supplied calendar-sensitive legality fingerprint; candidate A evidence must not be relabeled as final-artifact evidence.

## Remaining limits and next work

- Legacy has competitive full-course evidence; Pauper has casual full-course evidence. The other four formats have targeted complete matches, not final-archive full-course or every-card certification. Pauper's competitive five-unique-opponent trophy remains unplayed.
- Draw/ambiguous native finishes require review; voids never enter a replacement winner. Distinct accounts/basic review signals do not prevent collusion or all win trading.
- The global legality stamp conservatively pauses older seasons if any validator set list changes. Current paper bans are not fetched; this is installed native legality. Runtime-file replacement while running is unsupported.
- Prior-season membership stays private. Optional profile history is bounded; richer paging and historical deck inspection remain future work. Tournaments retain their separate Modern/field/hand-consent limits; league watchers and human Limited are not promoted here.
- This is same-Windows-host automated validation, not human usability, physical two-machine, Private-firewall or public/internet readiness. Remote artwork and public redistribution remain gated as previously documented.

Next: M4.1.1 stack/log presentation and native trigger/yield decisions, using focused unit/interaction/native scenarios and actual screenshots. No repeat of full league/tournament gates is planned for unrelated presentation changes.
