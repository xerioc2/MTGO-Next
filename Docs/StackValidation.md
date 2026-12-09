# M4.1.1 focused validation

The **0.17.1-alpha.1** local Windows portable delivers the visual stack, native pending-trigger ordering, managed safe priority preferences and searchable authorized timeline. The baseline is checkpoint `e74fbe8`. Validation was AI-executed on December 8 local time / December 9 UTC, using the owner's [change-scoped policy](DevelopmentWorkflow.md). This is a bounded feature increment, not every-card, human usability or release endurance certification.

## Delivery and provenance

- Archive: `.local/portable/20261209T054238Z-e0d5f9/MTGO-Next-0.17.1-alpha.1-win-x64-portable.zip`
- SHA-256: `2a3f44ebae487f789f02b8ac6ec7f6c570023f832a787e715d19470959f2bb1b`; **660,630,102 bytes**, 1,311 runtime files.
- Extracted executable: `.local/M411 F/2a3f44ebae48/MTGO Next-win32-x64/MTGO Next.exe`.
- Build passed. The existing 500 kB initial-bundle warning remains: **707.20 kB**. Budgets were not weakened. No push or publication occurred; public redistribution review remains separate.

[Whitelisted machine evidence](Validation/M411/evidence.json) records timestamps, artifact hashes, native identities, screenshot geometry and test scopes without credentials or full private snapshots. The pinned source is XMage `3094d3759325641498c084f912e33b2149e65143`; installed binaries identify as 1.4.63-V2, build 2026-11-17. Their complete Git provenance remains unverified. The public `GameView` extension checks normalized original source SHA `c9c2768c16d3084a2a499cdf9e0db310b27c712e2ea97b83fc88ac851349680f`, produces patched SHA `1ef199c82f4596addfc9500e9973ba2016c52b66d82224e0bcca6a0d9732a3f8`, retains serialized UID 1 and changes no rules or original jars.

## Selected checks and results

| Group / reason | Actual result |
|---|---|
| .NET units/security: shared DTOs, owned command endpoint and projection validation changed | **235 passed**, including stale/foreign trigger contexts, hidden source metadata and malformed history |
| Frontend: shared player/public stack, history, Settings and hover behavior changed | **186 tests / 18 files passed**; production build passed |
| Native contracts: raw ability mapping, ordering, serialization and public projection changed | **19 programs passed**, including stack, priority, observer, decision, recovery, serialization, Commander, Limited and Draft checks |
| Final F portable presentation | **Nine focused checks passed**, zero gameplay POSTs/page errors; inspection, target link, search/filter, repeated history, copy/export, 80 identities, reduced motion and dense four-seat layout |
| Native large stack, candidate E | **571 UI decisions**, 43 actual objects, two controllers, three adjacent piles; exact order/IDs retained; native last/bulk ordering and strict history sequence |
| Native targeted ordering, E | **70 UI decisions**, stack up to five; first/game-first/bulk and desktop reload; Man-o'-War stops at an unanswered native target |
| Native saved-last/reset, final F | **87 UI decisions**, stack up to five; first/game-last/bulk, reload, real authorization checks; Settings reset leaves the same open target unanswered |
| Ordinary two-human priority, E | **764 UI decisions**, about four minutes, purpose completed without finishing a match; hold/self-response, native stop/guard, current-stack yield interrupted by newly added objects, explicit cancel and real SSE renewal |
| Final F Commander regression | Two-seat opening, **57 UI decisions**, own opening hand/command zone and native commander cast; no complete-match claim |
| Final F Sealed regression | Native six-pack M10 pool, invalid empty-deck rejection, manual allocation/basic-land reload, **four gameplay decisions**; no complete-event claim |
| Final F ordinary launch | No QA/debugging flags or developer tools on child PATH; five services ready on loopback; window closure cleans services without forced exit |
| Saved-data preservation | Read-only exact comparison: **three saved decks / 58 inventory rows unchanged**, including raw revisions/data; development database hash unchanged |

E is archive SHA `5fb3ca33909872e761ecae3f2c7b8d184d66815de981c32c5e56cf3ba27531d8`. F changes hover presentation and a separator only. All **14 application/gateway executables and assemblies, 31 native jars and 60 bridge class contents** compared equal between E and F. Jar ZIP timestamps are not treated as class equality. Earlier E witnesses retain their original hash; they are not relabeled as F runs. The final F native scenario separately confirms the shipped UI/decision path.

## Native witness boundaries

The large scenario uses actual native Freeform Unlimited and custom opening-hand options. Mox Pearl/Sapphire/Ruby, Panharmonicon, Soul Warden, Soul's Attendant and Ornithopter enter through legal native decisions; no battlefield or outcome is injected. The 43-object view contains 21 own Warden triggers, 21 own Attendant triggers and an opponent trigger. Native placement ordering produces the asserted Warden/Attendant stack order. Every offered/stacked identity is retained.

These specialized scenarios use the portable Java/.NET/Angular assets and actual desktop controls, with **external QA HTTP forwarding and authoritative .NET DTO polling instead of SSE**. Production origin/navigation restrictions remain intact. This establishes native rules and player-facing controls, not normal SSE transport. The separate ordinary two-human priority witness uses production gateway/TLS/SSE without that shim.

The native checks reject five stale/foreign/unoffered contexts, missing credential (401), wrong origin (403) and wrong method (405), leaving the pending decision unchanged. Reload preserves the same live owned trigger choice without replay. Temporary bulk preferences reset before the individual Man-o'-War `GAME_TARGET`; game-only preferences remain until explicitly cleared. Final F Settings reset preserves that target's ID, status and offers. The external fixture shuts its owned bridge down and explicitly stops its separately launched engine/backend; this is distinct from ordinary desktop clean shutdown. Final read-only process/port inspection finds **zero matching owned QA processes and zero reserved listeners**.

The ordinary priority witness reaches the native mandatory Declare Attackers guard on turn 2. On turn 42, explicit Lava Spike then Lightning Bolt retain own priority and expand the stack from one to two. A yield is interrupted by new Dissolve/Negate/Counterspell objects while the original objects remain on the same game's stack; cancellation is explicit. Healthy SSE rotations reauthenticate before controls enable. No uncertain command is replayed. This demonstrates a configured-stop-or-combat-guard path, not every possible stop configuration.

## Visual acceptance

The before/after fixtures use the same **1600 × 1000 outer window / 1584 × 935 captured content**. They are explicitly synthetic, including their displayed log prose, and count as presentation evidence only. Compare [normal before](Validation/M411/before-normal-stack-before.png) with [normal after](Validation/M411/after-normal-stack-after.png), and [80 objects before](Validation/M411/before-large-stack-before.png) with [collapsed pile after](Validation/M411/after-large-stack-after.png) and [expanded individual identities](Validation/M411/after-large-stack-expanded-after.png).

The new 274-pixel stack rail labels controller/source/next resolution, retains compact history at its foot and scrolls expanded objects independently. Hover leaves its measured Y position unchanged (**0 px**) and inserts no flow inspector. Keyboard Enter expands rows/piles; explicit pin and Escape work; target links inspect exact visible IDs. Search plus damage filtering selects the expected entry; eight repeated entries expand to their original sequence markers. Copy is intercepted in QA without touching the owner's OS clipboard; actual local text download matches all 12 permitted entries. [Four-seat density](Validation/M411/after-dense-four-seat-after.png) retains 48 separate permanent IDs and independent scrolling. Small zone labels remain compact at this density; automated access is not human readability certification.

Reduced motion removes stack decoration. A short 60-frame presentation sample measured **4.145 ms mean / 4.3 ms maximum rAF spacing**, with **15,123,395 bytes** reported JS heap. These display-dependent observations are not sustained FPS, input-latency, memory-leak or match-wide performance certification. Mouse/keyboard response is verified through the resulting UI states. [Actual native 43-object view](Validation/M411/native-large-native-large-stack.png) is E, before the hover correction; [individual target](Validation/M411/native-target-native-individual-target.png) is final F.

## Failures diagnosed and corrected

Initial fixtures exposed two product defects: opponent/QA callbacks could run the controlled-human ordering reset, and pending native payloads were raw `AbilityView` objects rather than Swing source-card wrappers. Reset is now confined to the controlled human branch; raw ability views are mapped explicitly. Native regression checks and subsequent real scenarios pass. Original native serialization limits and manual default preferences remain intact.

Other failed attempts remain in local evidence: an Alpha printing was needed for Counterspell; a deck row exceeded the native quantity bound; the external QA strategy omitted explicit native mana-pool gestures; an exact intermediate-sequence wait outlived a valid newer UI view. These were fixture corrections, not relaxed legality or simulated transitions. An external-origin attempt was correctly blocked; the dedicated QA transport avoids changing production navigation policy. Earlier saved-last attempts either exited nonzero during fixture shutdown or timed out on a click while hover opened a flow inspector. They are **not passes**, even when an old inner report printed `passed`. Cleanup is bounded, hover is inert, and the fresh F invocation exits zero. Permission/certificate and PowerShell process-policy failures were rerun in the proper owned execution context; no global policy or test was weakened.

## Reproduction and intentional deferrals

Use `scripts/Test-Development.ps1 -Group Fast -Case StackUI`, `-Group Integration -Case NativeStack`, `-Group Desktop -Case StackVisual -PackageFile <pointer>` and the explicit `RealEngine` cases `TargetedTriggers`, `SavedTriggerLast` or `LargeStack`. Listing a group without a case executes nothing. Commander/Sealed use their existing drivers with `--opening`; normal launch uses `desktop-normal-launch.mjs`. These require development dependencies; the delivered Player Mode executable does not. QA automation remains outside production.

No full tournament, league course, complete multiplayer event or multi-hour endurance test was run for M4.1.1. Their lifecycle, matching, result and storage code did not change; relevant fast regressions and prior exact-artifact evidence are retained. Cube/full Draft/broadcast-event replay and exhaustive card/format/stop permutations are deferred. Expand scope if a focused failure implicates those boundaries.

Unavailable: arbitrary on-stack/drag permutation ordering; unverified trigger-specific automatic priority yields or cross-game automatic policies; complete durable private history across shutdown. History remains 2,000 received entries with an omitted count and 4,000 characters per entry, with unknown actors/causes kept unknown. Public history stays on the independent delayed watcher projection. Remote artwork and public hosting remain disabled. See [capability tiers](XMageCapabilityMatrix.md) before claiming broader support.
