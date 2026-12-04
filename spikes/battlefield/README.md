# Isolated battlefield renderer laboratory

This is a disposable research surface, not part of the Angular application. It uses original canvas-generated synthetic cards. No HEX artwork, assets, source, binaries or networking are used. The experiment cannot issue XMage commands.

From repository root:

```powershell
npm.cmd --prefix spikes/battlefield ci
npm.cmd --prefix spikes/battlefield start
```

Open http://127.0.0.1:5292. Choose DOM, Canvas 2D or PixiJS/WebGL and card count, then Load scene. Hover/click a card for inspection. The separate priority button records an explicit synthetic command without mutating the frozen fixture. Layout/animation state is separate from that fixture. The interface is intended for a fixed 1280×720 scene inside a desktop viewport; it is not a responsive product design.

For automated measurements, stop the manual server first. Install the same local Chrome helper used by the XMage spike (no browser download):

```powershell
npm.cmd install --prefix .local/xmage-browser --save-exact playwright@1.65.2
node spikes/battlefield/run.mjs --quick
node spikes/battlefield/run.mjs
node spikes/battlefield/summarize.mjs
```

The runner launches its own loopback server and installed Chrome, closes its contexts/browser and stops only that owned server afterward. It does not stop the .NET/Angular/XMage processes. Full run: 3 renderers × 4 counts × 2 repetitions, with a 1-second warmup and approximately 3.2 seconds of active sampling per case. It may take several minutes including setup, garbage collection and process-memory sampling. Repetition 2 reverses renderer order. `--quick` writes a separate output so it does not replace a full measurement.

Raw output/screenshots: ignored `.local/battlefield-results/`. `summarize.mjs` creates the sanitized checked-in measurement record at `Docs/Benchmarks/Battlefield-2026-12-03.json` from a full run. Do not substitute quick results for a full run.

All renderers share six generated 120×168 card textures, the same packed two-sided board and ten-card hand fan, animation trajectories, eight targeting curves, a reverse-order transformed-rectangle hit test and DOM inspector/priority control. DOM uses transformed image buttons and an SVG curve layer; Canvas draws cached images/curves; Pixi renders sprites/curves with its own ticker disabled and uses the same requestAnimationFrame loop. Every card moves every frame: this is a deliberately aggressive all-visible stress test, not representative of typical sparse updates.

The runner checks trusted pointer events, successful selection, an explicit priority click, and that immutable fixture sequence/priority/cards stay unchanged. It records animation-loop FPS and frame intervals, JavaScript draw-submission time, browser event-to-render-submission latency, JS heap after explicit GC and sampled peak, DOM node counts and summed Chrome process working sets/private memory when Windows process enumeration succeeds.

These are **not** hardware input-to-photon latency, presented-frame counts, total unique process memory or VRAM measurements. JS heap excludes GPU/native allocations; summed working sets can double-count shared pages and include browser/GPU/utility overhead. A null process-memory record is unavailable, not zero. All three page variants load the same Pixi module up front to keep page code/assets constant. Before-heap baseline includes the initial 24-card DOM scene; retained deltas are therefore relative to that baseline.

The benchmark isolates rendering from Angular change detection, network/engine latency, artwork downloading and rules calculations. It uses no WebGL `finish` or GPU timer query; draw time ends after commands are submitted. Headless Chrome's animation scheduling may follow the host refresh rate. A 240 FPS result is not proof that a real monitor displayed every frame.

See [BattlefieldUXResearch.md](../../Docs/BattlefieldUXResearch.md) for HEX observations, measurements, limitations and the recommended architecture.
