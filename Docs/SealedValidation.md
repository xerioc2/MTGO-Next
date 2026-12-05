# M3.0 Sealed validation

Final local artifact: **MTGO Next 0.6.0-alpha.1, Windows x64 portable**, 393,178,656 bytes; SHA-256 `31a30dee55b216655091eb19e3e5ff4d769450a3e697e50abf32ad03a4c6d9cd`. ZIP: `C:\Users\xerio\mtgo2.0\.local\portable\20261205T213615Z-330e62\MTGO-Next-0.6.0-alpha.1-win-x64-portable.zip`. Nothing was pushed or publicly published.

The exact ZIP was extracted into a path containing spaces and tested through the actual packaged Electron/Angular player controls, with developer tools removed from the child PATH/environment. This is autonomous AI-driven testing, not human usability acceptance or a clean-VM certification.

## Complete native events

| Product | Entrants | Rounds | Human matches / games | All native event matches / games | Human gameplay decisions | Outcome tier |
| --- | --- | --- | --- | --- | --- | --- |
| m10-six | 2 | 1 | 1 / 2 | 1 / 2 | 376 | Complete native event |
| m10-six | 4 | 2 | 2 / 5 | 4 / 9 | 840 | Complete native event |
| m15-six | 2 | 1 | 1 / 2 | 1 / 2 | 311 | Complete native event |

The final artifact completed **3 events**, including 4 human-controlled matches / 9 human games and 1527 explicit gameplay decisions. Other native computers also played their own pairings: all-event totals were 6 matches / 13 games. AI-only games are not counted as human-controlled games or actions.

Each event started through the Sealed product/opponent UI. XMage generated the owned 90-card pool; the editor showed real metadata/printing groups. Empty-deck submission was rejected by the native Limited validator. The QA selected 23 actual pool cards and 17 permitted basic lands through visible allocation controls, saved, reloaded the WebView, submitted explicitly and played actual games. Sideboarding used the same owned pool and native match callbacks. Global library decks remained unchanged.

Native end times and standings established completion; a match result alone did not. The four-entrant case crossed an actual native Swiss round and match-table boundary. No local scoring/pairing/winner calculation, fabricated game IDs, seeded packs, constructed fixture substitutions or automated human policy was shipped. Visible native opponent nonland cards outside the entire human pool demonstrate that the tested computers were not using a copy of the human deck. Their private pools were never projected to the browser.

[Machine evidence](Validation/Sealed-M30-2026-12-05.json) retains exact native standings/round games, tested configurations, independent candidates/failures, public opponent differences, screenshots and callback categories. Candidate counts are not combined into final-artifact results.

Earlier M10 candidates exposed missing native attacker deselection after a tapped creature left the offered attacker list. The bridge now exposes own declared combat UUID gestures and authorized native personal feedback. External QA can revise a rejected declaration; Player Mode never does so automatically. See SealedIntegration.md for the verified HumanPlayer contract. Prior Modern/Pauper checks stopped on a UI response wait with both pointer and keyboard activation. A targeted Pauper run and the final six-format run with background-window isolation passed. Final constructed QA synchronizes rendered decision identity/open status and records bounded input/request diagnostics; Sealed QA exercises pointer controls. The exact cause remains unproven and no production input fix is claimed. The external strategy also honors the native target minimum before finishing. No uncertain submitted command is retried. Failed runners and candidate counts remain distinct.

## Recovery, security and data

The final event-recovery test passed 5 checks: a bridge-only crash during construction restored the same living event/seat/pool and saved proposal with a fresh generation; a stale-generation allocation was rejected; explicit event restoration during a real game preserved engine/table/game/player with zero action replay; a fresh offered action worked; and explicit owned-event closure reported terminated without a completion date. That deliberately interrupted event is not counted as complete.

The first construction-recovery attempt failed because its temporary probe username exceeded the native configured maximum of 14. The corrected 12-character name preserves that constraint. Separate QA attempts stopped on an accessible-label mismatch and a null-versus-omitted date assertion; those failures remain retained rather than being rewritten as passing runs. Resolved transport errors now clear after reconnect.

Eight desktop lifecycle/security checks, 5 Commander recovery/viewport checks, 3 original-profile upgrade checks and 3 ordinary launch/closure checks passed on this same artifact. The ordinary EXE had no QA/debugging arguments or SDK tools on its PATH; all five services stayed loopback-only and normal closure stopped them. Default-profile validation preserved **3 saved decks and 58 inventory rows**, including exact stored deck record content. Mock replay and the native library remained usable.

WebView reload and tested living-engine bridge restoration are supported. Normal closure stops the engine, and the current supervisor fails closed on API-process failure; neither path can restore a tournament from a cached pool. Initial construction has no automatic submission timer after the documented native null guard. Native match sideboarding keeps its own server deadline, with native auto-completion/submission at expiry; the UI reports the supplied time without a countdown.

## Regressions and builds

| Constructed format | Complete match | Games | Explicit decisions |
| --- | --- | --- | --- |
| Standard | Yes | 2 | 183 |
| Pioneer | Yes | 2 | 176 |
| Modern | Yes | 3 | 272 |
| Legacy | Yes | 2 | 353 |
| Vintage | Yes | 2 | 276 |
| Pauper | Yes | 2 | 178 |

Commander completed both tested native games: 2 seats / 106 decisions; 4 seats / 246 decisions. The .NET suite passed **92 tests**, frontend **67 tests**, and all **12 native programs** passed, including original serialization/authentication/visibility/recovery checks and new Limited transfer checks. Production Angular output was 318,579 bytes initially; Windows self-contained backend/supervisor publishes, Java compilation and packaging passed.

The original 86 jars and resource quotas were not changed. A single compiled, pinned-source server-class correction honors the existing zero construction-time option; [integration](SealedIntegration.md) records exact source hash, expression replacement and compatibility limits. The distribution binary Git SHA remains unknown.

## Scope and next work

Sealed remains partial. Complete-event evidence covers the table above, not every product/card or every product-by-seat combination. Arbitrary sets/products, Sealed Elimination, Draft/Cube, remote humans and cold-engine restoration are unavailable or unverified. Exact paper collation, dynamic/special-card presentation, accessibility/human usability, signing, untouched-Windows installation and public redistribution remain outside this local alpha. Separate X-mana and request-dialog gaps remain in the [capability matrix](XMageCapabilityMatrix.md).

Next implement one complete native Booster Draft pod and resulting event, then an installed Cube Draft configuration using the shared event/pool boundary. See [the Limited plan](LimitedImplementationPlan.md). Preserve future artwork caching, playmats, compact multiplayer layouts, animations, adjustable panels, reduced motion and manual priority.

## Repeat locally

Build with scripts/Build-Portable.ps1, extract the complete ZIP and set .local/sealed-package.json to its absolute EXE/archive/SHA. The external m30-validation.mjs runs the bounded Sealed/recovery, constructed/Commander and lifecycle/data/ordinary-launch checks serially. Test-XMageBridge.ps1, dotnet test and frontend npm.cmd test/build cover focused regressions. Summarize-Sealed.mjs requires every final-artifact result to pass. QA scripts and generated/downloaded native sources remain outside the packaged player application.

No multi-hour endurance run, official MTGO connection, human technical intervention, push or release publication occurred.
