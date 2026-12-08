# M3.9 tournament validation

The **0.15.0-alpha.1 C7** portable candidate completed both private Modern structures through the actual player UI on December 8, 2026. Existing packaged regression validation is recorded separately below. Automated checks are not human usability testing or every-card/format certification.

Archive: `.local/portable/20261208T143052Z-0da1db/MTGO-Next-0.15.0-alpha.1-win-x64-portable.zip`, **660,476,782 bytes / 1311 runtime files**. SHA-256: `6f182e742debe0b1c3cb3f80519a885194c8c14e8c0c5b02fad054756f036d27`. The archive was extracted into an independent Windows folder, and the test removed developer tools from PATH. No upload or publication is authorized.

## Executed checks so far

- Full .NET regression suite: **199 passed**, including 13 competition tests covering account scope, locked/private decks, check-in, receipts, native result bindings/deduplication, no disconnect award, persistence, seeded advancement, audited void/replay, spectator revocation, public projection/delay and active-watcher capacity.
- Frontend: 159 tests passed; production build passes with the existing 500 kB warning budget unchanged.
- Native: 17 check programs pass, including the independent public projector's adversarial private-collection traps and configured native username bound. The Java test's `Unsafe` allocation is confined to the external check program and is not packaged.
- Pinned native Swiss helper has executed actual pairing output with three entries and a bye. This is pairing-contract evidence, not a played event.
- The complete final-artifact event run is `2026-12-08T14:44:06.641Z`–`14:52:08.668Z`, with **1,257 native-offered visible-control decisions**, five independent signed-in desktop profiles and zero frontend page errors. All gameplay seats were native human seats controlled by the external QA harness; no strategy was added to Player Mode.

## Complete player-facing events

| Structure | Entrants | Rounds | Played native matches / games | Byes | Outcome |
| --- | --- | --- | --- | --- | --- |
| Modern Swiss, best of one | 3 | 2 | **2 / 2** | **2** | Complete; native pairing helper, accepted results, manual next-round operation and final standings |
| Modern single elimination, best of one | 4 | Semifinals + final | **3 / 3** | 0 | Complete; both native semifinal winners advanced into the played final |

The harness created private events, registered accounts via invitations, imported/selected actual saved Modern decks, submitted exact revisions, checked in and opened every assigned match through the visible controls. It played lands, creatures, instants, mana, targets, triggers, priority and combat using current native offers. No concession, forced termination, seeded outcome or browser winner claim supplied these five results.

Swiss final points were **6 / 3 / 3**: the champion had two played wins; the other entrants each had one played loss and one distinct native pairing bye. The tied entries shared opponent points and game differential, so the published seed supplied the final deterministic order. Elimination final points were **6 / 3 / 0 / 0**, with the champion winning two games and the finalist winning one semifinal and losing the final. The five accepted native-result keys and game/table identities are distinct. A bye never became an invented played game.

After Swiss completion, the actual server UI restarted the owned engine. All five accounts signed in again with the same identities. The completed entries, locked revision references, pairings, scores, standings and winner remained exact; no active game was reconstructed. The subsequent four-account elimination event completed on that restarted service.

The actual public spectator UI displayed engine battlefield cards with hands count-only and no player command context. The last measured public frame was **5,088 ms** old for a five-second configuration. The UI switched between two different native semifinal games and showed the corresponding player context. Revocation removed authorized reads and cleared the displayed frame. A spectator's attempted validly shaped player command was denied without acquiring table membership. The gallery includes public OBS presentation and feature switching; invitation-bearing registration captures remain private.

Packaged negatives rejected outsider event reads/organizer controls, stale revisions, altered duplicate commands and an invented browser winner. Repeating the exact accepted start command returned its persisted receipt and created no additional native table. These are targeted account/competition checks, not internet-scale adversarial certification.

## Preserved failed attempts

Early C1 desktop attempts stopped before game creation on an automation selector/implicit-label mismatch. A C2 external Node runner crashed before producing a report; stale report pointers were rejected, and its exactly verified owned orphan server was exited through its own inspector. Subsequent C2 connection probes played 11 actual native decisions each but failed to produce a watcher listener. Inspection found the generated native username exceeded the pinned server's 14-character maximum. The correction has a focused native check.

The C3 watcher connected and its public feed passed the delay/hand-count/no-action checks, then the revoke probe exposed an unhandled local API error mapping. C5 rejected an invented browser winner claim without recording a result but returned a generic 503 instead of the expected 400; that mapping is corrected in the next candidate. No failed attempt is counted as a completed match, round, tournament or final-artifact pass. Incomplete owned games end when their isolated service is shut down, without invented winners.

The stronger C6 battlefield assertion rejected the cached pregame watcher frame. A focused live diagnosis observed `GAME_INIT` / sequence 1 / zero public cards, then one fresh native-offered UI response produced `GAME_UPDATE_AND_INFORM` / sequence 2 / two public cards. No completed game was claimed. The bridge now withholds the pregame cache until a subsequent native update, and QA continues legal visible-control play while the watcher attaches. A second external-runner exit without a new report required orderly inspector exits of exactly verified owned test apps; stale pointers were rejected again. Neither case terminated an unrelated process.

Later C7 harness failures included an unhandled response-wait rejection, reuse of a pre-watcher decision snapshot and an empty response during rapid automated interaction. The empty response's HTTP status was not captured, so it is not presented as a proven rate-limit diagnosis. The harness now records response status, handles wait failures, reads fresh state after its own extra interaction and uses a bounded 200 ms pace while retaining the existing service limits. A diagnostic selector alias was used only in a failed C7b run; the final successful run reads the real connection label directly. No uncertain player action was replayed. The failed purposes remain separate from the successful eight-minute complete-event run.

## Current availability and limits

- Community events: **Modern, 2–4 accounts**. Three-player Swiss and four-player elimination are player-facing complete-event evidence. Two-player events, elimination byes, automatic breaks/progression, pause/cancel/drop/no-show controls and latest-round void/replay have implementation/unit coverage where applicable; they are not all independently certified complete packaged permutations.
- Best of three is configurable through the verified native match interface; this event run used best of one. Existing ordinary best-of-three/sideboarding evidence remains separate from a completed best-of-three tournament.
- Swiss pairings come from XMage; standings use the documented **community** policy, not official MTR percentages. Structured draw/ambiguous early-quit ingestion, historical downstream bracket correction, larger fields and non-Modern community formats remain unavailable.
- Public spectator/broadcaster roles, battlefield-feed delay, OBS presentation and feature switching are demonstrated. Only the five-second delay was measured in the packaged event; 0/15/30/60-second settings share the bounded server policy but are not separately timed here. Private hands are disabled. Live event standings/schedules are outside the delayed battlefield feed, so this is not a spoiler-proof full-event delay.
- Late watchers wait for a post-init native update. Public final-frame/replay archives, advanced scenes, native peer-crash restoration, two-Windows-machine transport, human Limited tournaments and public hosting retain separate gates.
- Source/binary provenance, artwork/redistribution, unsupported callback/card and prior gameplay limitations remain as documented. No multi-hour endurance campaign, owner manual test, payment infrastructure, push or publication occurred.
- Initial admission is conservative: an existing waiting lobby/table membership can block event pairing, so entrants must leave/close it before starting this event. Lobby memberships/decks are not silently removed. More granular per-entrant start errors, embedded round context on the battlefield and denser directory/standings layout remain UX follow-ups. The played events used free signed-in accounts.

## Existing workflow regressions

All nine workflows passed on the same C7 archive:

| Workflow | Executed result |
| --- | --- |
| Offline Modern vs native computer | Complete best-of-three, **2 native games / 249 decisions**; computer won 2–0 |
| Local Commander | Two-player opening with an actual command-zone cast, **98 decisions**; not a completed game |
| Guest multiplayer | Independent guest gameplay/stack response, **121 decisions**; opening purpose only |
| Sealed | M10 native private pool, invalid-deck rejection, manual construction/reload and **11 opening decisions** |
| Booster Draft | Four seats, **45 explicit human picks**, then native Limited construction/game opening, **4 decisions** |
| Pauper Cube | Four seats, **45 explicit human picks**, then native Limited construction/game opening, **4 decisions** |
| Media/preferences | **8 checks** |
| Saved-data upgrade | **4 checks / 3 preserved decks** |
| Ordinary executable launch | **3 checks**, without developer tools or QA launch flags |

Limited draft/opening purposes do not establish complete human Limited tournaments. The first Commander shuffle ended with only two owned lands before the cast witness; its failed report remains separate from the fresh-shuffle pass under the unchanged criterion. An initial Sealed read connection reset also remains separate from the unchanged successful rerun. No tests, native rules, rate limits, authentication or result integrity were weakened.

The owner's **3 original saved decks / 58 inventory rows** and development database remain exact under read-only preservation checks. The final audit finds **0 owned application processes and 0 application listeners**, with no final forced cleanup and no unrelated process terminated. Earlier failed external-runner inspector cleanup remains explicitly recorded.

[Whitelisted machine evidence](Validation/M39-2026-12-08.json) and [six safe captures](Validation/M39/captures.json) bind these outcomes to the final archive. Screenshots containing active invitations remain outside tracked documentation. Initial production bundle: **625.49 kB**, retaining the unchanged **500 kB warning budget**. Public redistribution review remains pending; this is a local portable alpha.
