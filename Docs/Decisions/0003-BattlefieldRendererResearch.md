# ADR 0003: Preserve the app; isolate battlefield rendering

Date: December 3, 2026. Status: Accepted research direction; no production renderer migration approved or implemented.

HEX's historical presentation is a UX reference, not a source of reusable assets/code. Keep Angular for navigation, collection/deck workflows and semantic gameplay controls. Preserve authoritative snapshots independently from display poses and animation lifetimes.

The isolated DOM/Canvas/Pixi benchmark found essentially equal loop rates at 24–120 moving cards on this high-end machine. At 1,200 moving cards, mean loop rate was 88.4 FPS for DOM, 237.9 for Canvas and 239.7 for Pixi. These are headless rAF measurements; not physical presentations or a low-end-device guarantee. See [research and measurement limits](../BattlefieldUXResearch.md).

Retain DOM now. In a later task, extract renderer-neutral scene/layout and pointer-intent contracts before considering an optional Pixi surface for dense boards. Canvas remains a credible simpler candidate/fallback. No evidence justifies replacing collection/deck forms with a GPU renderer or rewriting the frontend.

Manual priority, stops, yields/cancel-yield, precise targets/modes/trigger ordering and accessibility remain outside decorative animation. XMage stays authoritative, and missing decision contracts must be implemented before richer gestures can dispatch them. Animation completion cannot create a command or change state.

Consequences: no production dependencies or existing M1/XMage routes changed. Further acceptance requires realistic authorized snapshots, sparse/idle workloads, low-end and DPR2/native-host testing, context recovery, texture budgets and semantic keyboard/screen-reader parity. Large-scene throughput does not establish dense-board readability.
