# M3.4 — Multiplayer validation

The primary path is demonstrated: two independently authenticated desktop clients completed an authoritative Modern best-of-three using distinct imported decks and visible manual controls. The first passing artifact was candidate C5, **two games / 353 explicit UI decisions**, with a real counterspell response, targets, combat, both human sideboards and matching native results. Its separate recovery run completed two concession/quit-based games with 14 decisions. Those lifecycle outcomes are distinct from natural gameplay.

The final candidate is **0.10.0-alpha.1**, `.local/portable/20261207T011642Z-2135df/MTGO-Next-0.10.0-alpha.1-win-x64-portable.zip`, **660,226,146 bytes**, SHA-256 `07b71a208d047b59caa9eb6738b404b6c693227b82b19c3c0a106232f2feafaf`. Final-candidate desktop checks are in progress; passing C5 results must not be relabeled as final-artifact results. Build outputs contain self-contained .NET runtimes, Java, Electron, pinned XMage and notices. No developer tools are required at runtime, and nothing is uploaded or published.

Validation uses separate actual Electron windows, local origins, libraries, cookies and player credentials on **one Windows machine**. Both native seats are checked as human; native computers do not control either seat. External QA clicks each player's current visible controls and is absent from the payload. Hidden-hand instance IDs are checked against every other player's projection. These are automated checks, not a human usability study, every-card certification, a clean-VM test or cross-machine validation.

## Executed checks

| Check | Evidence tier |
| --- | --- |
| .NET | 122 tests passed, including real TLS wrong-pin rejection, lease/code expiry, private membership, stale revisions and safe owner cancellation |
| Frontend | 97 tests passed; production build passed, including visible lost-engine generation and no automatic mutation retry |
| Native | 15 short programs passed after the human-wait correction; original serialization budgets/corrections retained |
| C5 human Modern | 2 natural games / 353 UI decisions; distinct full decks, real stack response, manual sideboards and native result |
| C5 recovery/security | UI refresh/relaunch, stable origin, gateway restart with native PIDs/identity/decision retained, 18-second sideboard wait, explicit concession/quit; 2 lifecycle games / 14 decisions |
| C5 offline Modern | 3 games / 304 UI decisions against explicit native AI |
| C5 offline Commander | Fresh four-seat opening/casting passed, 202 decisions; a prior two-seat opening subrun passed 34 decisions before the aggregate two-to-four setup harness failed |
| C5 Sealed | M10 private pool, manual allocation/native validation and opening, 3 gameplay decisions; deliberately closed, no complete new event |
| C6 Cube | 8-seat native Pauper Cube, 45 explicit human picks, private pool/manual deck/native validation and 3 opening decisions; no complete new event |
| Desktop persistence/startup | Local media/playmat checks, owner upgrade/mock/data checks and ordinary launch passed on their recorded candidates; exact hashes remain in machine evidence |

## Failures and limits

Earlier candidates are preserved separately. C1 failed its Windows TLS handshake with an ephemeral PFX key. C2 exposed Electron/BoringSSL's rejection of the non-CA self-signed leaf as its trust anchor. C3 connected both desktop identities but exposed response-less gateway read handlers; explicit return blocks corrected the JSON route mapping. C4 completed one game/154 decisions with a stack response, then the QA harness watched the wrong sideboard response route and a native sideboard wait exposed the 15-second watchdog problem. C5 corrected both without declaring transport returns final rules acceptance.

Targeted QA also caught stale lobby gestures, an HTTP Host test that failed at certificate hostname verification before HTTP, and a forged-command test that first stopped at the local Origin boundary. Corrected tests reach the intended gateway checks while preserving all earlier rejections. A joint Commander opening harness hid its second setup panel; the fresh four-seat case passed. Sealed's gameplay passed but its ordinary close confirmation blocked harness cleanup; the owned test was closed and external Limited QA cleanup made bounded. One new UI test initially did not await the async lobby result; its completed-response check passes. No product security control was relaxed to accommodate these failures.

The C7 four-human Commander attempt verified four separate human sessions/decks, a manual mulligan and 109 UI decisions, then failed during an attempted elimination check while the harness left another human's current priority unanswered. It exposed a real false watchdog timeout for already-submitted players waiting for another native priority owner. The narrow correction uses a later verified native view, retains unconfirmed/non-actionable state and keeps missing-owned-decision detection. Four-human completion remains unclaimed pending a passing native elimination/result check. A C9 GUI startup assertion initially counted Chromium subprocesses as main windows; it was narrowed to the actual owned main process and the startup probe was cleaned up.

Separate native X-mana emission, full rollback workflows, other unobserved decisions, human Limited events, spectators, cross-machine transport, public authentication/deployment, hostile-local-user isolation, signing and clean-Windows validation remain open. Pinned XMage validators do not certify current official legality. Native anonymous remoting remains internal-only. Engine/native-player-process loss is not restored from cached state. See [security](M34SecurityModel.md), [architecture](M34MultiplayerArchitecture.md), [player instructions](M34PlayerSessions.md) and the preserved [M3.3 baseline](M33GameplayValidation.md).
