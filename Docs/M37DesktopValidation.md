# M3.7 packaged desktop validation

Version under validation: **0.13.0-alpha.1**. Baseline: M3.6.2 checkpoint **5f99b74**, with its immutable gameplay and recovery evidence preserved. Validation uses isolated owned desktop/server profiles, exact portable archive hashes and real bundled XMage. The owner performs no installation, debugging or manual test steps. Automated checks do not certify human usability.

## Scope and method

The actual desktop controls create accounts, review server identity, sign in, create/join named lobbies, choose independent imported saved decks, mark ready and start. The external QA harness alone chooses native-offered human responses. No strategy, seeded gameplay, automatic human decisions or fault control is packaged into Player Mode.

Acceptance requires a full native Modern match, native results and return to the same persistent lobby, normal server restart with stable account/membership IDs, recoverable player interruption, hidden-hand isolation, four-account Commander setup/combat/targeting and preservation of offline/Limited/media/library workflows. Opening-only checks remain explicitly separate from complete games/events. Native engine loss must be reported as lost, never reconstructed from cached state.

## Intermediate outcomes

The first candidate's account/lobby restart probe created two accounts and restored their named membership after a normal server restart, then failed its strict accessible-lobby click because inserted label punctuation had been encoded as question marks. The failed report is retained; it is not a completed gameplay result. The label encoding was corrected. A second candidate was built before the final receipt-retention/native-creation-bound and portable-instructions changes; no gameplay outcome is assigned to it.

The third candidate's probe passed account restart/sign-in and the preceding live authentication negatives, then stopped before gameplay because the external duplicate-submission probe tried Not Ready without first selecting a deck. The product definitively rejected that invalid request. The external probe now tests duplicate invitation rotation, an operation valid in that state; it does not replay the rejected request. A source review also closed a legacy guest-join route that could admit metadata membership into a persistent lobby before failing native join, and separated guest capacity from registered-account counts. Focused regression tests cover both boundaries. These failed/incomplete probes are not successful matches.

The fourth candidate's first transport probe ended with an unlabelled socket hang-up while a fresh guest's native startup was pending; its exact original transport cause remains unproven. The external requester had a 15-second response budget, shorter than the application's 90-second guest-startup allowance; the focused requester now uses that startup allowance and labels route/timeouts. A later attempt correctly rejected an already-invalidated invitation with 404 where the external probe expected the valid-invitation guest-route guard's 400. The probe now rotates a fresh invitation before checking that separate boundary. No uncertain request was replayed.

The fifth candidate initially rejected stale readiness before gameplay: the external harness observed player counts but had not waited for the current revision after another account's deck selection. The client correctly rejected it. Waiting for the actual lobby revision fixed the harness. A final source check also bounded pending/failed receipt retention, not only successful receipts; its unit regression verifies uncertain receipts survive engine restart without replay.

## Verified Modern account workflow

Final candidate C5, **0.13.0-alpha.1**, SHA-256 `030b9afd2f8efe7e662b30f3f842a382829b1d17d10a8c04ed11d8e15e7ba091`, **660,343,576 bytes / 1311 runtime files**, completes **two natural Modern games / 728 explicit native-offered UI decisions**, with independent aggro/control imports, manual stack responses/targeting/combat/sideboarding and hidden-hand UUID isolation. The authoritative native result is `Account Human 2 [0-2], Account Human 1 [2-0]`. This is a complete match, not a concession/quit substitution.

Two actual desktop accounts create and join a named lobby, restart the rules server, sign in again with stable account/lobby/member IDs, explicitly select distinct saved decks and mark Ready. A desktop relaunch and gateway-only restart preserve the same account, native process IDs and pending native decision, with **zero gameplay replays**. After the result both accounts return to the same lobby with readiness/submissions cleared; the owner signs out and later signs in with the same account. Encrypted remembered credentials are inspected only through safe protected-file shape assertions. No password or bearer is exported to public evidence.

The delivery archive is `.local/portable/20261207T140729Z-60a9bd/MTGO-Next-0.13.0-alpha.1-win-x64-portable.zip`. Unit/frontend/native checks pass at **186 / 138 / 16**. The production initial bundle is **559.07 kB**, warning **59.07 kB** above the unchanged 500 kB target. Final packaged workflow results, screenshots and preservation/shutdown checks follow. No multi-hour endurance test or renderer experiment is run.

## Four-account Commander and real engine loss

The same final archive passes a focused **637-decision** four-account Commander workflow: four independently imported decks/commanders, normal server restart and stable membership, independent deck selection/readiness, manual native combat against **two distinct native defenders**, and explicit spell selections involving **four distinct native player targets**. Its maximum observed battlefield is **23 native objects**. This is account-owned gameplay evidence, not a repeat of M3.6.2's separate 40-object rendering fixture or a complete Commander match. The older fixture remains unchanged; the M3.7 observer asserts its own declared combat/target/lifecycle purpose.

An actual player desktop relaunch preserves its own account/native decision with zero replay. After the focused gameplay purpose, the host explicitly restarts the owned rules server. All four accounts sign in again with the same IDs and lobby membership; the old unfinished game is **lost**, has **no result/winner**, clears deck submissions/readiness and is not reconstructed. Explicit Return to Lobby restores only the waiting lobby metadata. All four measured gameplay viewports are **1904×1015 content pixels**, with **0px whole-page overflow** and four player zone docks. These observations are not human usability or every-card certification.

## Presentation limitations found during review

Account/lobby pages currently require vertical scrolling. The inherited guest replacement controls remain visible alongside account sign-out. After a new engine run, the owner can see an invalidated invite and its minimum-date expiry until choosing **New game invite**; the server correctly rejects it. A prior native authentication banner can also remain visible during fresh native-session preparation after account sign-in. The lobby's own authenticated identity/lost-game message and Return to Lobby remain functional, and stale native controls stay disabled. These are known presentation/feedback gaps for the next UX pass, not evidence that a lost match was restored.

The regression runner's first offline invocation lacked the `executable` field expected by older QA drivers. Electron did not launch; a fresh failed report with zero game decisions was produced and rejected by the collector. Supplying the actual extracted executable path fixed the external input; the failed invocation/log/report remain preserved. No developer-tool installation or application change was needed. The collector separately requires a fresh invocation time and exact artifact hash before accepting any report.

## Final-archive regressions and preservation

All **nine** packaged regression workflows pass on this same archive:

| Workflow | Actual result | Scope |
| --- | --- | --- |
| Offline Modern | 3 natural games / 509 UI decisions; native computer wins 2–1 | Complete match; human outcome is not fabricated |
| Local two-seat Commander | 69 decisions | Construction/opening only; no complete game claim |
| Guest private multiplayer | 125 decisions | Personal-code UI, distinct saved decks, native opening/stack response; deliberately incomplete |
| Sealed M10 six-pack | 11 decisions | Manual native pool/deck construction and opening; not a complete event |
| Four-seat M10 Swiss Draft | 45 explicit human picks, then 11 game decisions | Native draft completes, manual construction/opening; not a completed tournament |
| Four-seat Pauper Swiss Cube | 45 explicit human picks, then 12 game decisions; 0 mandatory human selections | Native draft completes, manual construction/opening; not a completed tournament |
| Media/preferences | 8 checks | Exact-printing local artwork, playmats, reduced motion and preferences |
| Upgrade | 4 checks, 3 saved decks retained | Existing saved identities and records preserved |
| Ordinary executable | 3 checks | No QA/debug flags or developer tools on child PATH; bundled services start and close normally |

The owner's actual **3 raw saved decks / 58 inventory rows** and development database remain unchanged under read-only before/after comparison. Final process/listener audit at **2026-12-07T14:38:48Z** records **0 owned application processes / 0 application listeners**, no forced final cleanup and no unrelated process termination. The final ZIP's size/hash were recomputed and match. [Sanitized machine evidence](Validation/M37-2026-12-07.json) retains individual scopes and failed attempts; [capture manifest](Validation/M37/captures.json) binds **16 actual UI captures** to this archive.

## Captures and remaining gates

* [Persistent lobby before restart](Validation/M37/modern-ready-persistent-private-lobby-before-restart.png)
* [Returned Modern lobby and native result](Validation/M37/modern-ready-returned-to-persistent-lobby.png)
* [Four-account native combat](Validation/M37/commander-native-combat.png)
* [Four-account native targeting](Validation/M37/commander-native-targeting.png)
* [Lost engine with retained membership](Validation/M37/commander-lost-engine-preserved-private-lobby.png)

All validation uses independent desktop profiles on **one Windows OS**. No suitable second isolated Windows environment became available, no network-profile/firewall setting was changed, and no two-Windows/Private-firewall or internet deployment result is claimed. All format/card tiers remain partial. Human Limited, native peer-crash restoration, account reset/administration, external providers, spectators and secure public hosting remain unavailable or unvalidated as documented. No owner technical work, human usability certification, push or publication occurred. Next: simplify account/lobby feedback and administration, then advance authenticated human Limited and remaining native decision gaps with the same ownership boundaries.
