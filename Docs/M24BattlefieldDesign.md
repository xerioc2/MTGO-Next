# M2.4 battlefield design

This is an incremental Angular DOM extension of the existing battlefield, informed by [the completed HEX study](BattlefieldUXResearch.md). Navigation, collection and deckbuilding remain Angular. No PixiJS/Canvas production dependency or proprietary artwork was introduced.

## Interaction and layout

- Opposing battlefields are separated by player, with life, sampled native clock, active-player and priority labels. Creature/land/other lanes use explicit native type data; unknown mock types remain “Other permanents.” Cards never shrink indefinitely.
- A horizontally scrollable hand preserves readable cards even in the deliberately large regression hands. Hover/focus previews are larger DOM text panels. Clicking inspection pins it; Enter/Space use native button behavior, Escape/close dismiss. Inspection never selects a target or submits a command. Select is a separate offered-action control.
- The inspector shows authorized mana cost, type, rules, characteristics, marked damage, counters and aura/equipment relations. Text interpolation prevents native formatting strings becoming executable HTML. It derives from the latest snapshot by ID and disappears when identity is hidden or the game/session changes; no secret inspection cache is retained.
- Selectable, engine-selected, attacking, blocking and tapped states have text/border cues as well as color. A hidden battlefield object can remain a face-down placeholder without exposing inspection data. Current target chips offer removal only when the bridge offers the corresponding action.
- Manual priority/confirmation remains outside the scrollable candidate list. Stack entries show native order/targets; combat has a textual attacker/defender/blocker list. The log and stack can collapse. At narrow widths controls precede the board, the hand scrolls internally, and textual relationships remain available.

## Presentation and authority

`GameCard` is a small OnPush presentation component. It emits inspect/pin/select intentions; the parent submits only a current engine action through existing session/revision guards. Snapshots remain immutable. There is no local rules model or automatic priority pass.

Tap/untap uses a 120 ms CSS transform; card arrival and new stack entries use a restrained 160 ms cue; marked damage has a brief 180 ms emphasis. Removing a stack entry updates the view immediately. A bounded “left the stack” note does not assert whether it resolved, was countered or was otherwise removed. These effects are cosmetic and never gate commands, clocks, state application, target validation or engine callbacks. Reduced-motion media preferences disable transitions/animations.

Target/combat curves are an optional pointer-transparent SVG overlay on the DOM. Geometry is sampled after layout, coalesced to one rAF on snapshot/resize/scroll/presentation changes. There is no permanent animation loop in the application. At most 40 visible relationship curves are drawn; complete textual relationships remain available. Mobile hides curves. Geometry/hit-testing does not provide legal choices.

This milestone adds arrival cues rather than a full source-to-destination flight/exit animation system. It adds text/DOM targeting, not drag-and-drop or global gameplay shortcuts. The distinction avoids presenting an unconfirmed command as a completed move.

## Measurements and limits

The existing [renderer baseline](Benchmarks/Battlefield-2026-12-03.json) remains the architecture reference: 24/120/480/1200 synthetic objects, DOM/Canvas/Pixi, two repetitions, with every card continuously animated. Its definitions and workload differ from real Angular play; do not rank new gameplay runs against it as if they were the same experiment. The isolated quick rerun, if included in evidence, is a 24-object regression check and does not replace that full baseline.

M2.4's browser driver samples rAF frame intervals while real game decisions update Angular, trusted pointerdown-to-next-rAF delay and Chromium's available JS-heap estimate. It records input counts, percentiles and heap samples in actual gameplay traces. These are not presented frames, hardware input-to-photon latency, engine/network completion latency, retained heap after GC, native/GPU memory or a long-duration soak. Resizes, inspection and screenshots can produce isolated stalls; report distributions and maxima transparently.

Browser assertions cover hover/pin/keyboard, zero gameplay POSTs from inspection/resize/motion preferences, reduced motion, a 390 px no-overflow layout, actual aura/equipment inspection, native +1/+1 counters, target revision and engine actions from cards. Significant views and numeric decisions are captured under `.local/xmage-evidence/m24-*.png`. The final [validation report](Validation/XMage-M24-2026-12-03.json) includes measured results and sanitized checkpoints.

Selected actual gameplay measurements (headless Chrome; all cards in these fixtures remain represented in the DOM):

| Run | rAF FPS | p95 frame interval | p95 pointer → next rAF | Sampled JS heap peak | Maximum frame interval |
| --- | ---: | ---: | ---: | ---: | ---: |
| Combined combat + recovery | 232.17 | 4.30 ms | 2.60 ms | 18.49 MiB | 133.50 ms |
| Target revision + damage | 212.26 | 4.30 ms | 2.60 ms | 17.49 MiB | 133.50 ms |
| Library replacement choice | 207.01 | 4.50 ms | 6.50 ms | 19.06 MiB | 175.10 ms |

These runs rendered up to 37 hand/battlefield objects and included screenshot/resize/inspection work; isolated stalls remain visible in the report. The independent 24-object quick benchmark measured about 239.7–239.8 rAF FPS for DOM, Canvas and Pixi with 4.3 ms p95 intervals. It is a different workload, not a claim that rich Angular cards equal synthetic textures at every scale.

Review screenshots: [actual combat assignment and pinned inspection](Validation/M24-Battlefield-Combat.png), [actual competing replacement choice](Validation/M24-Replacement-Choice.png). No HEX/card-art assets are present.

The measured ordinary/complex boards support retaining DOM. Dense-board virtualization/culling, keyboard focus audits across long lists, high-DPI/manual screen-reader testing and hours-long resource testing remain necessary before calling this a packaged competitive client. There is no evidence here requiring a renderer rewrite.
