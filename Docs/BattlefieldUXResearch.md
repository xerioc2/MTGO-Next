# Battlefield UX and rendering research

December 3, 2026. Status: isolated research complete; no production renderer migration.

**Recommendation:** retain Angular for navigation, collection management, deckbuilding, the stack/decision panels and accessible controls. Keep the working DOM battlefield while introducing a small renderer boundary in a later task. PixiJS/WebGL is a credible optional renderer for dense animated battlefields; Canvas 2D is also competitive for this workload. The measurements do not justify an immediate frontend rewrite or a mandatory WebGL dependency for ordinary games.

## Research method and evidence limits

Reviewed the publisher's historical [Steam page](https://store.steampowered.com/app/410380/HEX_Shards_of_Fate/), its screenshot gallery and the [Gameplay Trailer HEX video](https://shared.akamai.steamstatic.com/store_item_assets/steam/apps/256662722/movie_max.mp4) linked through Steam's app-details metadata (movie ID 256662722). The directly reviewed trailer is 61.844 seconds, 1920×1080, 30000/1001 FPS. Gameplay portions around 4.5–16 seconds were inspected as sequential frames, including a dense combat sequence around 11–13 seconds. Marketing cuts are not representative unedited sessions, and footage cannot establish original input latency, client frame rate or exact animation settings.

Reviewed all ten Steam gallery images, with detailed battlefield references in gallery images 0, 2, 6 and 9. Also reviewed the historical collection/deckbuilder screenshot in [GAMES.CH's October 2014 tutorial](https://www.games.ch/10431-hex---shards/artikel/hex---shards-of-fate-how-to-play-hex-HQd/). The [2016 Amaz tutorial](https://www.youtube.com/watch?v=cKRAk4vJmiw) and [2016 introductory video](https://www.youtube.com/watch?v=rts1mt2KlnE) were located as longer-form references; their metadata was reviewed, not their complete recordings. Findings below distinguish direct visual observation from period reports and our own recommendations.

Reference media was used only in ignored local research files, not incorporated into the application, benchmark, screenshots of our benchmark, or tracked documentation. No HEX client binaries, source code or extracted assets were used. All benchmark card artwork is generated from simple original shapes/text.

## What to borrow from HEX—and what to improve

| Area | Historical observation / evidence | MTGO Next recommendation |
| --- | --- | --- |
| Movement and feedback | The reviewed trailer shows cards moving between focus and battlefield positions, short glow/impact cues and a stable underlying table. | Use stable instance IDs and interruptible interpolation between authoritative positions. Separate selection, command submission, engine acceptance and resolution visually. Never move a card as if a pending request already resolved. |
| Battlefield layout | The Steam images show opposing rows, peripheral player/deck information, a central play area and a prominent confirmation control. | Reserve fixed lanes for players, battlefield groups, hand, stack and prompts. Keep stack/priority controls outside the animated surface so dense layouts cannot cover them. Avoid decorative perspective that reduces text legibility. |
| Scaling | The trailer's crowded scene packs troops into multiple rows and reduces their apparent size. Screenshots still need inspection to read small rules text. | Apply a minimum useful scale, then offer pan/zoom, more lanes and a searchable object list rather than shrinking indefinitely. Rendering 1,200 objects does not make 1,200 cards readable. |
| Hand and inspection | The Steam images show a shallow overlapping hand fan. Period player reports praise larger cards and hover enlargement after a UI revision. | Use a shallow fan with stable centers, a raised selected card, hover/focus preview and a pinnable DOM inspector. A compact straight-hand option should remain available. Inspection must not steal priority or require a modal confirmation cycle. |
| Priority/phase | A left-side phase indicator, central state symbols and large controls distinguish main/defense/end phases in the inspected images. | Show phase, active player, priority holder and current decision explicitly as text, not glow/color alone. Preserve manual pass priority, response windows, configurable stops/yields and a cancel-yield command. A visual delay must never extend a game clock. |
| Targets | Steam image 9 shows highlighted candidate cards, visible linking curves and an Accept control during targeting. | Draw candidate/selected targets with distinct shapes, labels and endpoints. Targets must come from the engine's current decision schema. Support explicit target order, repeated targets where allowed, required/optional targets and cancellation only when offered. |
| Combat | Steam image 6 and the 11–13s trailer segment show curved relations and tapped/rotated cards. Dense scenes have many crossing arcs. | Offer a dedicated combat assignment layer, selected-group isolation and a textual attacker/blocker/damage-order list. Keep every distinct object selectable; do not silently combine apparently identical tokens. |
| Collection/deckbuilder | The reviewed GAMES.CH screenshot separates a scrollable collection grid from the deck/reserves below, with search/filter/sort controls and counts. | Keep these workflows in Angular with semantic inputs, virtualized/query-backed browsing, named decks and owned/required counts. A game-board renderer does not improve text filtering or forms. |

These are interaction patterns, not a proposal to reproduce HEX's card frames, circular arena, illustrations, effects, branding or exact layout.

### Period discussion and technical context

A developer-marked [2017 Steam response](https://steamcommunity.com/app/410380/discussions/0/3182216552768629654/) describes an All Cards deckbuilder filter and card details for unowned cards. This supports preserving the distinction between catalog availability and ownership in our pending M1.2 work. It is platform-specific historical guidance, not proof that the PC client had identical controls.

First-person [2014 player discussion](https://forums.somethingawful.com/showthread.php?pagenumber=173&perpage=40&threadid=3551015&userid=0) praises hover microzoom and a hand-layout revision, while reporting missing cancellation controls and problematic delayed feedback. Treat those as anecdotal reports, not reproduced engine defects. Another [discussion](https://forums.somethingawful.com/showthread.php?threadid=3551015&userid=138606) calls out the readability cost of small angled cards. The transferable lesson is predictable selection, clear pending states and easy inspection—not copying every presentation choice.

A [2017 WineHQ report by Jeff Hoogland](https://forum.winehq.org/viewtopic.php?t=29745) includes an actual client log identifying Unity 5.6.2p2, managed assemblies and graphics initialization. That supports a Unity-based client for that build. It does **not** reveal HEX's complete renderer architecture, batching strategy, animation scheduler, network authority boundary or performance at large board sizes. No source inspection or reverse engineering was performed, and Unity's presence is not evidence that our client should adopt a game engine.

### Animation timing proposal

The following are **new tuning starting points**, not measured HEX timings: 80–120 ms hover/focus emphasis, 100–160 ms tap/untap, 160–240 ms zone movement, and brief optional 120–200 ms resolution emphasis. Permit zero-duration/reduced-motion operation. Test these values with players; do not turn them into a mandatory sequential queue.

Input acknowledgment and legal decision controls should be available immediately. If a newer snapshot arrives mid-transition, retarget from the current displayed pose, discard superseded decorative effects and preserve only semantically necessary history in the log. No command, rules transition, target validity, clock, priority transfer or hidden-information projection may depend on an animation-complete callback.

## Isolated benchmark

Source: [`spikes/battlefield`](../spikes/battlefield/README.md). It runs on its own loopback port 5292 and imports no Angular/XMage/application modules. It does not touch M1 storage or send gameplay requests. No changes were made to `src/frontend`, backend routes, game models or the Java bridge for this research.

Compared:

1. **DOM transforms:** image buttons positioned using CSS transforms, plus an SVG targeting layer.
2. **Canvas 2D:** cached card images and targeting curves redrawn each frame.
3. **PixiJS 8.23.0 / WebGL:** textured sprites and a Graphics targeting overlay, using our common rAF loop rather than a second ticker.

All cases share six original 120×168 textures, a two-sided layout, a small hand fan, eight curves, the same continuous movement/rotation, the same reverse-order transformed-rectangle hit test and a common DOM inspector. Every card moves every frame with all cards visible and no culling. This deliberately stresses rendering; typical Magic play has many stationary objects and sparse updates. Pixi highlights use tint while DOM/Canvas use outlines, so implementations are functionally comparable rather than pixel-identical.

Each measured case used a fresh browser context, 1-second warmup and approximately 3.2 seconds of sampling. Counts: **24, 120, 480 and 1,200 cards**, two repetitions each, renderer order reversed in repetition two: **24 runs**. Trusted Chrome pointer movements/clicks drive inspection. A separate explicit priority-button check verifies that a command is recorded while the frozen fixture remains unchanged. No animation causes a priority command. The benchmark includes no actual Magic legality calculation.

### Environment and definitions

- Installed headless Chrome **158.0.8127.89**, Windows, AMD Ryzen 9 9950X, 32 logical cores, approximately **125.6 GiB** RAM available to the OS.
- Pixi reports **NVIDIA GeForce RTX 5080**, ANGLE D3D11. OS graphics information reports approximately 239 Hz on that adapter; rAF measurements approach 240 Hz. The other installed adapter reports 60 Hz.
- Viewport **1360×1000**, scene **1280×720**, device scale factor **1**. No CPU throttling or software-renderer flag. Existing development services were left running; this was not an exclusively controlled machine.
- “FPS” below means **measured rAF loop rate**, not counted physical screen presentations. Headless scheduling is not proof of actual display scanout. Draw times end after renderer submission, without `gl.finish` or GPU timestamp queries.
- “Input” means **trusted browser event timestamp → end of the next application draw/submission** for hover/click feedback. It excludes device sampling, OS input latency, compositor presentation, physical display response, network and XMage processing. It is not a hardware input-to-photon or standardized INP measurement.
- Heap is measured using Chrome DevTools Protocol after explicit garbage collection; sampled peak is also recorded in the JSON. It excludes DOM/native/GPU allocations. All three variants load the same Pixi module, so the experiment controls shared module/assets rather than measuring an incremental production bundle cost.
- Working set is the **sum of resident working sets of the benchmark Chrome processes** after sampling. Shared pages may be counted multiple times, and browser/GPU/utility overhead is included. It is not unique resident memory or VRAM. One process enumeration failed; that record is null rather than invented.

### Actual measurements

FPS and JS heap are means of two runs. Frame/input p95 columns are the **worse of the two run-level p95 values**, not a pooled percentile. Working sets show each available repetition. Full sanitized per-run values, frame samples, draw timing and memory fields are committed in [the measurement record](Benchmarks/Battlefield-2026-12-03.json); raw event samples and synthetic screenshots remain in ignored `.local/battlefield-results`.

| Cards | Renderer | Mean loop FPS | Worst p95 frame ms | Worst p95 input→submit ms | Mean post-GC JS MiB | Chrome working set sum MiB |
| ---: | --- | ---: | ---: | ---: | ---: | --- |
| 24 | DOM | 239.7 | 4.3 | 4.4 | 4.00 | 488 / 513 |
| 24 | Canvas 2D | 239.7 | 4.3 | 4.1 | 3.90 | 482 / 510 |
| 24 | Pixi/WebGL | 239.7 | 4.3 | 3.6 | 5.88 | 506 / 519 |
| 120 | DOM | 239.1 | 4.3 | 5.1 | 4.08 | 528 / 534 |
| 120 | Canvas 2D | 239.8 | 4.3 | 4.1 | 3.96 | 511 / 513 |
| 120 | Pixi/WebGL | 239.7 | 4.3 | 4.5 | 6.09 | 524 / 518 |
| 480 | DOM | 211.6 | 8.3 | 8.2 | 4.37 | 613 / 594 |
| 480 | Canvas 2D | 239.8 | 4.3 | 4.7 | 4.14 | 531 / 526 |
| 480 | Pixi/WebGL | 239.7 | 4.3 | 4.5 | 6.64 | 523 / 527 |
| 1,200 | DOM | 88.4 | 16.7 | 18.3 | 4.69 | 586 / unavailable |
| 1,200 | Canvas 2D | 237.9 | 4.3 | 7.2 | 4.49 | 549 / 535 |
| 1,200 | Pixi/WebGL | 239.7 | 4.3 | 4.2 | 7.85 | 525 / 522 |

### Interpretation

At 24–120 cards all three approaches reach the scheduling ceiling. There is no useful measured FPS advantage to replacing the working DOM board at those loads. At 480 moving objects, DOM begins missing that high-refresh budget; at 1,200, it is about **2.7× slower** than Pixi on animation-loop rate, and its measured feedback submission latency is higher. Canvas remains close to Pixi in FPS while Pixi has better worst-run input submission latency in the largest case. Pixi retains more JS heap; the DOM's smaller JS heap must not be confused with lower total memory, because DOM/compositor allocations live elsewhere.

Only two repetitions and a high-end GPU were tested. Differences of tenths of a millisecond at the ceiling are not a meaningful winner. The full-repaint stress case favors batched drawing over a large transformed DOM; it does not establish the crossover for stationary boards, sparse updates, accessibility-heavy controls, low-end hardware or realistic card-image residency. No claim is made about Chrome on integrated/mobile GPUs, Safari, Firefox, 4K/DPR2, Tauri/WebView2, GPU context loss or WebGPU.

## Architecture recommendation coordinated with XMage

```text
XMage player-specific GameView
  → Java whitelist projection → .NET validation → immutable GameSnapshot store
       ├─ Angular stack, clocks, decisions, inspector, object list and accessibility
       └─ pure layout(scene viewport, snapshot) → renderer-neutral scene
            → display poses / animations → DOM | Canvas2D | Pixi

pointer / keyboard intent → current decision + current snapshot validation
  → explicit GameCommand → .NET → Java bridge → authoritative engine
```

1. **Keep Angular's existing application surface.** A separate battlefield surface should be hosted by an Angular component, with its rAF loop outside routine change detection. Bridge new snapshots into signals once per accepted engine update. Angular should still own readable text/forms, focus, command validation feedback, stack ordering and the inspector.
2. **Separate layout from drawing first.** A renderer-neutral scene contains stable object IDs, projected visibility, poses, visual counters, attachment edges and target/combat relations. A renderer consumes that scene and emits intents; it does not own `GameSnapshot`, enumerate Magic-legal actions or reach into `SessionImpl`.
3. **Keep DOM operational.** Retain it for normal matches and accessible fallback. Canvas 2D provides a smaller implementation surface and measured strong performance for cached flat cards. Pixi is the stronger candidate when a maintained scene graph, texture atlases, batching, layered effects and many animated edges are worth its added dependency/context lifecycle. This experiment does not require shipping both new renderers immediately.
4. **Do not turn the renderer into a decision engine.** Existing XMage support still lacks complete mana/ability/combat decisions. Add those typed contracts before mapping gestures to them. A visual target arrow cannot create a legal target, and a mana animation cannot pay a cost. Unsupported engine prompts must stay explicit and paused.
5. **Use the latest authority during animation.** Stamp input intents with object ID, current decision/message identity and snapshot sequence. Reject stale intents. If a card's displayed old pose is still moving after it left the relevant zone, it must not remain actionable merely because its sprite is visible. Reconnect or sequence recovery replaces the scene from the latest full snapshot and clears pending speculative visuals.
6. **Preserve precise manual control.** Pass priority, stops, yields/cancel-yield, optional actions, mode/target order, trigger order, combat ordering and stack selection remain explicit controls. Reduced motion and instant settling must preserve exactly the same decisions and clocks. Provide semantic focus/object-list counterparts for every Canvas/WebGL interaction; the benchmark's simple canvas interaction is not itself an accessible product implementation.

### Dense-board clarity strategy

Keep separate player and card-type lanes with stable positions. Reserve an expanded combat workspace and pinned inspector. Fade unrelated edges while retaining a discoverable complete relationship list; show labels/patterns as well as color. Allow user-controlled zoom/pan and focus-on-selection. Visually collapse only user-selected groups whose constituent IDs remain accessible, and automatically expand them when a decision requires distinguishing members. Never merge counters, attachments, differing controllers or other relevant permanent states into one implied rules object. Preserve engine order independently from visual sort order.

The 1,200-card scene is intentionally packed beyond readability. A fast renderer solves drawing throughput, not information architecture. Do not use that result to justify a thousand tiny cards or a screen full of crossing lines.

### Proposed follow-up, not implemented here

Define a small `BattlefieldRenderer` contract with `mount`, `setScene`, `resize`, `setReducedMotion`, `hitTest` and `dispose`, plus intent callbacks. Compare one optional Pixi adapter against the DOM using recorded **authorized, redacted** XMage snapshots once decision coverage exists. Include texture-cache budgets, per-face references, resolution scaling, image loading failures, context-loss/recovery and accessible overlays. Measure native-host/browser performance before choosing a default. Do not add rendering concerns to the Java bridge.

## Validation and reproduction

Executed full 24-case Chrome benchmark; all cases passed trusted input, selected-card, manual-priority and immutable-fixture assertions without page errors. JavaScript syntax checks passed. A quick three-renderer check was also run during setup. Benchmark-only installation added PixiJS under `spikes/battlefield` with its own lockfile; production Angular dependencies were unchanged. The existing Chrome helper from the XMage spike was reused. No application builds, existing service restarts or game actions were needed; no claim is made that the full application suite was rerun for this isolated change.

Run commands and metric definitions are in [the benchmark README](../spikes/battlefield/README.md). `node spikes/battlefield/run.mjs` starts/stops only its own benchmark server/browser. `--quick` writes a separate result file. `summarize.mjs` converts a full raw measurement into the sanitized checked-in record. Do not run a heavy application build at the same time as a timed measurement.

Primary rendering/measurement references: [PixiJS performance guidance](https://pixijs.com/8.x/guides/production/performance-tips/) (batching, text/filters/event traversal), [MDN memory API limits](https://developer.mozilla.org/en-US/docs/Web/API/Performance/memory), [Chrome performance measurement tools](https://developer.chrome.com/docs/devtools/performance/reference). These explain mechanisms and limitations; the numbers above are from our executed benchmark, not vendor claims.
