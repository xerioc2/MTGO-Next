# M3.6.2 visual and gameplay validation

Delivered local **0.12.2-alpha.1**, **660,296,524 bytes**, SHA-256 `f4068b3b901c197e56991cd23474b47b552b0f070b0e68585250e9378e387786`, at `.local/portable/20261207T100400Z-caaaf9/MTGO-Next-0.12.2-alpha.1-win-x64-portable.zip`. M3.6.1 was checkpointed first at **16be7e9**. The final archive is C8; earlier results retain their original identities. [Machine evidence](Validation/M362-2026-12-07.json) and [capture manifest](Validation/M362/captures.json) contain the exact scope.

## Executed checks

Passed **177 .NET tests, 131 frontend tests and 16 native check programs**, plus production/frontend/portable builds. The production initial bundle is **543.11 kB**, with a **43.11 kB warning above the unchanged 500 kB target**; the build succeeds. Native priority parser/mapping, hidden-information boundaries, stale drags, keyboard guards, inert magnification and existing regression assertions remain intact.

| Actual packaged scenario | Outcome | Explicit game decisions | Scope |
| --- | --- | ---: | --- |
| Two-human Modern, final C8 | Pass | 497 | 2 natural games; complete match, own artifact |
| Final native priority probe | Pass | 660 | Focused stop/hold/self-response/live-stack interruption/cancel; no winner |
| Final ordinary opening | Pass | 148 | Drag, keyboard, inspection, preferences and resize; no winner |
| Final offline Modern | Pass | 472 | 3 games; complete match vs native computer |
| Final large Commander | Pass | 1120 | 42 maximum native objects; focused layout, not a complete match |
| Final zone omnibus | Pass | 1475 | Strict purpose outcome remains separate from combined coverage |
| Final replacement exile | Pass | 71 | Native Rest in Peace combat purpose; no full match |
| Final recovery/security | Pass | 15 | Explicit concession/quit lifecycle and deliberate engine loss; not natural-match evidence |

The final archive's eight regression cases pass independently: offline Modern, local Commander opening, Sealed construction/opening, Draft, Cube, media/preferences, upgrade and ordinary executable launch. Draft and Cube each record **45 / 45 explicit human picks**, followed by manual native deck construction and opening play. Draft, match and tournament completion remain distinct. New Limited opening checks do not replace earlier complete-event evidence or certify human multiplayer Limited.

Across the two final zone scenarios, **1546 game gestures** supply **all 15 listed purposes**. The omnibus is **passed** and remains labeled accordingly. Native attachment/control differences, authorized zone contents and replacement exile use actual UUIDs; no card-name movement correlation is introduced.

The large-board scenario uses four separately authenticated human seats with normal imported Krenko Goblins decks. The external QA policy deliberately declines optional attacks until the 40-object layout purpose is met; XMage supplies all cards, abilities, mana, token creation and outcomes. This policy is absent from Player Mode. The focused run is stopped without a winner; it is not another naturally completed Commander game. M3.6.1's full natural 80-object game remains separate historical evidence.

## Verified native priority behavior

On C8, the configured profile pass returns at the native **Declare Attackers** guard in turn **1**, in the same turn as requested; no browser phase scheduler passes priority. Holding an offered Monastery Swiftspear play returns priority to its owner, who explicitly casts Lightning Bolt above it. The same-live-stack test records original UUIDs still present plus new **Negate, Counterspell, Mana Leak, Counterspell, Dissolve, Mana Leak, Dissolve** objects, then a fresh owned priority decision before explicit cancellation. This is bounded proof of interruption of that actual native yield. It does not establish every native stop/yield combination or an upstream threading guarantee.

C3's complete Modern match supplies its own hold/self-response/stop/cancel and ordinary cross-client counterspell evidence. Its old later-counterspell interruption association is rejected. Backend, supervisor, Java, engine, gateway and 49 bridge classes compare byte-identical across C3/C4/C5; outcomes are still labeled by the archive on which they ran. C8 additionally completes its own offline match and focused human priority probe. Its host/gateway/frontend add explicit SSE renewal; Java, engine, supervisor and bridge classes remain identical to C5; Host and gateway changes are separately recorded. [Priority semantics and recovery](M362PriorityControls.md) explain manual defaults, one-shot profiles, explicit cancellation and uncertain-outcome safeguards.

## Authenticated stream renewal

The local host and gateway retain their **30-second source budgets**. The host allows eight local streams; the gateway limits each authenticated player to two. Player expiry and table ownership checks remain in force. The gateway handles normal EOF/budget cancellation. The outer host restores the actual browser-abort token after canceling upstream, rechecks local authentication, and emits only a named renewal on a started successful native stream. Its transport-only tail is capped at one second and contains no cached view. Closed browsers, local revocation, shutdown and failed/non-SSE responses do not renew; each replacement GET rechecks remote player expiry and ownership. The UI closes that stream and immediately reconnects through authentication, without an error-banner/layout jump. Controls remain disabled until an authorized live snapshot arrives; cached state and an on-open event cannot enable them. No rule or preference request is queued or replayed. Real final Modern observes **6 renewal events** during its complete match. Unit tests separately reject expired/aborted renewal and stale sources. The first two renewal candidates did not demonstrate the wire event: normal EOF needed handling, then the outer host budget canceled first. Unit and live checks were kept separate. The source-confirmed normal-renewal defect does not establish the exact cause of every earlier no-receipt gesture.

## Visual and performance observations

Native Windows outer bounds were requested at 1920×1080 and 2560×1440. Actual renderer content is 1904×1015 and 2544×1375 because of frame/menu borders. Recorded gameplay captures have no whole-page overflow; hands, permanents, zones and decisions retain their own scrolling. One computer's resized windows do not certify another display, DPI setting or Windows machine.

| Native scene | Requested outer | Renderer content | Sample rAF/s | p95 frame interval | Renderer JS heap |
| --- | --- | --- | ---: | ---: | ---: |
| constructed / 3 objects | 1920×1080 | 1904×1015 | 239.2 | 4.30 ms | 11.0 MiB |
| constructed / 3 objects | 2560×1440 | 2544×1375 | 239.7 | 4.30 ms | 11.1 MiB |
| large-commander / 42 objects | 1920×1080 | 1904×1015 | 211.6 | 8.30 ms | 12.6 MiB |
| large-commander / 42 objects | 2560×1440 | 2544×1375 | 239.5 | 4.30 ms | 12.7 MiB |

Each row samples **60 actual requestAnimationFrame intervals**, approximately a quarter second on this high-refresh display. These are short real-board observations, not match-wide frame-rate or endurance guarantees. The machine record also stores bounded browser event-to-next-frame, fetch-start/duration and fresh-native-decision distributions. They are not mouse-to-photon latency; new-decision timing includes native/player waits and observer work. Electron Browser/GPU/Utility/Tab working sets are recorded separately in KiB, without claiming all-process Java/.NET memory or a leak test.

Input accounting separates accepted game commands, optional priority-preference requests and additional presentation gestures. The actual UI uses a primary priority button, visible native-offered object controls and a real summary gesture to reveal the full action list. Every drag retains a click alternative; typing, repeats and non-priority shortcuts do not submit decisions. Automated discovery and geometry assertions are not human usability approval.

## Before and after

The scenes have different native games, cards and object counts. These are presentation comparisons, not an identical-state pixel-diff test.

| Scene | Before: 0.12.1 | After: final 0.12.2 |
| --- | --- | --- |
| Two-player zones and table | [Native equipment scene](Validation/M361/zones-before-equipment.png) | [1080 window](Validation/M362/constructed-constructed-1080-window.png), [1440 window](Validation/M362/constructed-constructed-1440-window.png) |
| Large Commander | [80-object milestone game](Validation/M361/commander-native-large-four-player-board.png) | [Large 1080 window](Validation/M362/commander-large-commander-1080-window.png), [large 1440 window](Validation/M362/commander-large-commander-1440-window.png) |
| Precision and inspection | [Zone/attachment baseline](M361VisualValidation.md) | [Native stop panel](Validation/M362/priority-constructed-1080-window.png), [inert magnifier](Validation/M362/constructed-hover-enlarged.png), [custom layout/reduced motion](Validation/M362/constructed-custom-layout-reduced-motion.png) |

Selected attachment and Limited captures accompany the [gallery manifest](Validation/M362/captures.json). Original placeholders and separately imported original/local images are used; no HEX/Arena assets or unapproved remote artwork are included.

## Iteration evidence

The first 0.12.2 candidate, SHA-256 `aa809127a5ebd1067d83a9b9e0c66ba3c7e364a14f316be7e3fa9823d113220f`, passed a 109-decision real two-human opening with drag, keyboard priority and native counterspell interaction. It was deliberately stopped without a complete-match claim. Its 1080p/1440p measurements and screenshots exposed long hand titles extending controls beyond the hand area, a need to reserve local land space, and a vertically arranged hold checkbox. The following candidate uses uniform hand frames, compact readable lands and a horizontal checkbox. Group counts were also scoped to their actual owner/controller.

A separate C1 preference probe observed hold/self-response, Lightning Bolt above an owned Goblin Guide, a stack-yield request, counterspell play and cancellation. It failed its configured-stop purpose after 532 commands: the native turn-yield returned at the next upkeep rather than the expected combat step. Its original interruption collector was not bounded to the same live stack, so its counterspell observation does not establish interruption of that yield. Inspection of the installed Human player plugin established that turn-yield bypasses step checks and that unchecked step preferences can also persistently pass empty priority points. C3 replaces that mapping with a bounded native stop-profile/pass operation and restores manual settings on the next native human dialog. The failed predecessor is retained; its successful subobservations do not promote the failed feature to validated.

C3 completed a natural two-game Modern match with 666 explicit UI decisions, hold/self-response, native stop-profile return at the mandatory Declare Attackers guard, explicit stack-yield/cancel and ordinary counterspell priority views. Its old collector also associated a later turn's counterspell with an earlier canceled yield. That association is rejected. The corrected external collector requires the same game/turn, an original native stack UUID still present, an added native stack UUID and an owned fresh priority decision before cancellation. New focused evidence is evaluated against that stricter predicate; historical raw reports are retained unchanged.

Early frontend checks caught a missing key-event argument, a non-Element keyboard target and an incomplete test offer fixture. They were corrected without weakening prior assertions. Restricted .NET certificate tests initially failed when Windows temporary key material was inaccessible; the same suite passed with access to its owned test keys, with no certificate/security code relaxation. The native preferences parser and all original native check programs pass.

Two earlier C5 Commander probes stopped after 550 and 158 accepted decisions, respectively at a click and a global Space gesture; another stopped after 69 decisions during pass-button activation. They remain failed with no replay. The external harness now checks enabled native controls and uses an atomic focused Enter gesture; no force-click, direct game API strategy or relaxed client guard is used.

C4's four-human attempt stopped after 2,118 accepted decisions, two native eliminations and a 33-object peak when a click produced no command receipt. Its uncertain gesture was not replayed, and no native callback failure is inferred. It failed the 40-object purpose and remains failed. The first C5 focused priority probe received a 503 preparing its second native session before gameplay; the native cause remains unproven. A fresh service and new codes produced the separate passing probe, without retrying the uncertain code.

C6 and C7 each had an external Node process exit with Windows status 0xC0000409 before producing a report. Their app processes were explicitly cleaned up within their verified owned candidate folders. A stale predecessor report pointer was rejected; the runner now binds reports to the actual invocation time and artifact. No game outcome is attributed to that crash. Later final shutdown cleanliness is separate from this forced intermediate cleanup.

The C7 imported-deck priority probe did not observe interruption during its original live yield window and failed that strict purpose. Its later counterspells are not substituted as proof. The final external strategy reserves a cheap spell and a counter for the test window and waits for public mana-source conditions, while selecting only native offers. Player Mode contains no such strategy. The final evidence collector also normalizes direct ordinary-launch reports and report-pointer files without retaking or relabeling their gameplay.

## Preservation, scope and remaining work

The exact **3 raw saved decks / 58 inventory rows**, development database and existing menu/media preferences are preserved. Owned application processes and reserved listeners are zero after orderly cleanup; unrelated processes were not terminated. Final ordinary-launch validation uses the exact EXE without QA/debug arguments or developer tools on child PATH.

All format tiers remain partial. Human Limited, spectators, native X-mana certification, full rollback, peer-crash restoration, two-Windows/private-firewall validation and public deployment retain their documented gaps. The occasional unproven native-session preparation failure and failed external click remain disclosed. Long names/small multiplayer cards may still require magnification or inspection. Some inherited Limited/menu wording still refers to research or an upcoming visual milestone and needs a later editorial pass. No Arena/HEX-quality certification, every-card claim or human usability approval follows from these checks. No multi-hour soak, network-profile change, firewall widening, push or publication occurred. Next major feature priority remains persistent private accounts/lobbies under the existing staged security plan.
