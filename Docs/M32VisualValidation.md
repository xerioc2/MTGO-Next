# M3.2 — Executed visual and gameplay validation

Validated local Windows x64 portable **0.8.0-alpha.1**. ZIP: `.local\portable\20261206T050603Z-be7431\MTGO-Next-0.8.0-alpha.1-win-x64-portable.zip` (393,232,922 bytes). SHA-256: `d9efdf2c59368e251ff3d204372bc181d06268958e52fac34a87d073c650332b`. Extract the complete ZIP and open **MTGO Next.exe**. No developer runtime is required. This unsigned local artifact was not pushed or published.

The [machine evidence](Validation/M32-2026-12-05.json) binds completed checks to that exact archive. Tests ran on the existing Windows workstation, through an extracted path containing spaces and with developer tool paths removed from the child environment. AI automation is not human usability certification or clean-VM testing.

## Before and after

Before images use the validated 0.7.0 artifact; after images use this exact 0.8.0 artifact. Native games have independent draws, boards and outcomes; these are presentation comparisons, not identical-state performance comparisons. Both use original placeholders. No proprietary client graphics were copied.

| Scene | Before | After |
| --- | --- | --- |
| Two-player Modern | [View](Images/M32/before-modern.png) | [View](Images/M32/after-modern.png) |
| Four-player Commander | [View](Images/M32/before-commander.png) | [View](Images/M32/after-commander.png) |
| Large native battlefield | [View](Images/M32/before-large.png) | [View](Images/M32/after-large.png) |
| Stack interaction | [View](Images/M32/before-stack.png) | [View](Images/M32/after-stack.png) |
| Target selection | [View](Images/M32/before-target.png) | [View](Images/M32/after-target.png) |
| Card inspection | [View](Images/M32/before-inspection.png) | [View](Images/M32/after-inspection.png) |
| Draft pack | [View](Images/M32/before-draft.png) | [View](Images/M32/after-draft.png) |
| Sealed construction | [View](Images/M32/before-sealed.png) | [View](Images/M32/after-sealed.png) |

![The new four-player battlefield](Images/M32/after-commander.png)

Additional actual-app captures show [stack inspection](Images/M32/stack-inspection.png), an [imported original playmat](Images/M32/custom-playmat.png), [printed-face artwork](Images/M32/printed-faces.png) and [appearance settings](Images/M32/appearance-settings.png).

## Geometry

The old four-player 1920×1080 capture needed 2126 px of document height. The new normal and captured large native boards remain inside the viewport; individual lanes, hand and rail can scroll. Largest captured native boards: 77 before / 53 after (independent games).

| New four-player viewport | Document height | Whole-page overflow |
| --- | --- | --- |
| 1920×1080 | 1080 | No |
| 2560×1440 | 1440 | No |
| 3440×1440 | 1440 | No |
| 1280×800 | 800 | No |
| 125% zoom | 864 | No |

Three-player geometry also passed the synthetic preview; a three-human/three-seat gameplay workflow is not certified. 125% Electron zoom exercises CSS scaling, not every physical high-DPI configuration.

## Gameplay and regression checks

- **104 .NET tests, 84 frontend tests, 13 native check programs passed.** Production Angular build, two self-contained .NET publishes, Java compilation and Electron packaging passed.
- Modern: complete 2-game match / 178 explicit decisions, including native mana, target, combat, stack and sideboard interaction. Hold priority was sent with an offered play and a subsequent owned native priority decision displayed that spell on the stack. Visible native stack inspection also passed.
- Commander: complete two-player game / 234 decisions; complete four-player game / 164 decisions. Elimination, surviving opponents and final native completion remain distinct.
- M10 Draft and Pauper Cube: **45 explicit picks each**, native passing/pick barriers, own 45-card pool, manual construction, native validation, saved local copy and an opening legal play. These short regressions explicitly close the owned event; they do **not** claim a complete 0.8 Draft/Cube tournament. The completed 0.7 events remain [historical evidence](DraftValidation.md).
- M10 Sealed: complete native event, 2 human games / 269 decisions, including Limited sideboarding and authoritative final standings.
- Focused security/lifecycle, live Commander bridge recovery and Sealed recovery passed. The original **3 saved deck records and 58 inventory rows** were preserved, as were the tested ordinary-profile menu/scale/table settings. Mock replay worked. Ordinary no-QA-argument launch and owned-child shutdown passed.

All player actions came from actual current engine offers. Strategies exist only in external QA scripts; normal Player Mode contains no human action strategy. Existing unavailable callbacks, products, remote play and card-specific limitations remain in the [capability matrix](XMageCapabilityMatrix.md).

## Artwork and playmats

The packaged media flow passed 8 checks: original PNG/JPG/WebP import, invalid SVG rejection, exact-printing image display and credits, separate real two-face printing images, rendered local playmat, fullscreen entry/exit, cold restart, bounded eviction, clearing and reset. It sent **0 native gameplay POSTs** and observed **0 external page requests**. The cache fixture occupied 23.4 MiB before applying a 16 MiB limit; the resulting artwork total was 15.51 MiB. These are original generated QA images, not official artwork. Hidden cached-card suppression and stale asynchronous leases have separate boundary tests. Remote Scryfall remains disabled; see [rights findings](M32CardArtwork.md).

## Responsiveness and memory

DOM measurements use the final shipped frontend assets. Idle synthetic scenes contain 100/250/500 permanents plus seven hand cards. They sample requestAnimationFrame on this uncapped workstation; high idle rates are not a display-FPS promise. The active scene changes 100 objects 20 times/second, moves a visible own object, and accepts 20 trusted inspection clicks. It averaged **60.43 FPS**, with **29.3 ms p95 frame spacing**, at most 4 inert ghosts and 9.85 MiB sampled JS heap. Burst/warm-up latency remains visible in the raw results.

| Idle synthetic permanents | Observed rAF/s | P95 frame spacing | Sampled JS heap |
| --- | --- | --- | --- |
| 100 | 239.66 | 4.3 ms | 7.54 MiB |
| 250 | 219.62 | 8.3 ms | 7.87 MiB |
| 500 | 219.62 | 8.3 ms | 12.42 MiB |

The active frame sample lasts three seconds; the twenty inspection clicks span the longer active-update run. Neither sample is a sustained minimum-frame-rate guarantee.

| Actual packaged input measurement | Modern median / p95 | Commander median / p95 |
| --- | --- | --- |
| Click to fetch initiation | 0.3 / 0.4 ms | 0.3 / 0.4 ms |
| Click to next rAF callback | 1.5 / 3.6 ms | 0.9 / 1.9 ms |
| Click to fresh native decision in DOM | 27.2 / 85.1 ms | 72.3 / 346.2 ms |

These software timings include browser/network/engine scheduling; a fresh decision may be a mana/target prompt rather than spell resolution. They are not hardware click-to-photon measurements. Renderer JS heap and [Electron process working/private memory](https://www.electronjs.org/docs/latest/api/structures/memory-info) are recorded separately; neither represents the complete client/engine memory footprint or GPU device allocations. The synthetic high-density scenes do not load a proprietary image archive. Balanced/low effects and reduced motion remain available. The evidence supports retaining Angular DOM; no Canvas/PixiJS production renderer was introduced.

## Failures and limits

Earlier candidates exposed a wrong catalog lookup method, collapsed-host lazy-loading deadlock and a blocked DOM fullscreen request. Corrections use the existing guarded POST, a visible semantic intersection target, and a sender-bound desktop window IPC without relaxing permission handlers. Additional harness failures involved offscreen lazy images, exact source-selector text and cache completion/count assumptions; failed attempts remain in the machine evidence. Earlier M3.0/M3.1 intermittent action-response waits remain unresolved; this milestone does not claim to have fixed their cause.

Some large/mixed lanes and enlarged hands require internal scrolling; the collection inspector can be below the deck editor. Token/emblem images need an actual known printing, some face/phase variants are not gameplay-certified, and object-ID changes cannot always animate continuously. The engine/binary revision uncertainty and existing serialization/security protections remain documented. No new multi-hour soak, official MTGO connection, public server, push or publication occurred.

## Repeatable checks

Use the [desktop build guide](DesktopDelivery.md) to build a local artifact and point `.local/m32-package.json` and the existing format package pointers to its extracted executable/archive/SHA. Run `node spikes/xmage/m32-validation.mjs` (or named cases), `node spikes/rendering/m32-preview.mjs`, the normal .NET/frontend checks and `scripts/Test-XMageBridge.ps1`. Finally run `node scripts/Summarize-M32.mjs`; it refuses missing, failed or mismatched-archive evidence. QA sources and synthetic endpoints are not packaged.
