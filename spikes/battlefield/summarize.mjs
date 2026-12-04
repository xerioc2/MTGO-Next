import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../../", import.meta.url));
const input = JSON.parse(
  readFileSync(root + "/.local/battlefield-results/results.json", "utf8"),
);
const metadata = {
  recordedAt: input.metadata.recordedAt,
  browser: input.metadata.browser,
  mode: input.metadata.mode,
  cpu: input.metadata.cpu,
  logicalCores: input.metadata.logicalCores,
  totalMemoryGiB: input.metadata.totalMemoryGiB,
  gpu: input.results.find((r) => r.gpu)?.gpu,
  viewport: input.metadata.viewport,
  scene: input.metadata.scene,
  deviceScaleFactor: input.metadata.deviceScaleFactor,
  pixiVersion: input.metadata.pixiVersion,
  warmupMs: input.metadata.warmupMs,
  sampleDurationMs: input.metadata.sampleDurationMs,
  repeats: input.metadata.repeats,
};
const fields = [
  "renderer",
  "count",
  "repeat",
  "backend",
  "setupMs",
  "frameSamples",
  "fps",
  "frameP50Ms",
  "frameP95Ms",
  "frameMaxMs",
  "framesOver25Ms",
  "drawP50Ms",
  "drawP95Ms",
  "inputCount",
  "eventToRenderP50Ms",
  "eventToRenderP95Ms",
  "handlerToRenderP95Ms",
  "jsHeapBeforeBytes",
  "jsHeapAfterGcBytes",
  "jsHeapRetainedDeltaBytes",
  "jsHeapSamplePeakBytes",
  "domNodes",
  "chromeWorkingSetSumBytes",
  "chromePrivateSumBytes",
  "checks",
  "errors",
];
const runs = input.results.map((r) =>
  Object.fromEntries(fields.map((f) => [f, r[f]])),
);
const groups = [];
for (const count of [24, 120, 480, 1200])
  for (const renderer of ["dom", "canvas", "pixi"]) {
    const rs = runs.filter((r) => r.count === count && r.renderer === renderer);
    if (!rs.length) continue;
    const mean = (key) => rs.reduce((sum, r) => sum + r[key], 0) / rs.length;
    const available = rs.filter((r) => r.chromeWorkingSetSumBytes !== null);
    groups.push({
      count,
      renderer,
      runs: rs.length,
      meanFps: mean("fps"),
      minFps: Math.min(...rs.map((r) => r.fps)),
      maxFps: Math.max(...rs.map((r) => r.fps)),
      worstRunP95FrameMs: Math.max(...rs.map((r) => r.frameP95Ms)),
      worstRunP95InputMs: Math.max(...rs.map((r) => r.eventToRenderP95Ms)),
      meanPostGcHeapMiB: mean("jsHeapAfterGcBytes") / 2 ** 20,
      meanPostGcHeapDeltaMiB: mean("jsHeapRetainedDeltaBytes") / 2 ** 20,
      workingSetMiB: available.map((r) => r.chromeWorkingSetSumBytes / 2 ** 20),
      meanDrawP95Ms: mean("drawP95Ms"),
    });
  }
mkdirSync(root + "/Docs/Benchmarks", { recursive: true });
writeFileSync(
  root + "/Docs/Benchmarks/Battlefield-2026-12-03.json",
  JSON.stringify(
    {
      metadata,
      definitions: {
        fps: "rAF callback rate, not physically presented frames",
        input:
          "trusted browser event.timeStamp to end of renderer draw/submission, not OS-to-photon",
        heap: "CDP JS heap after explicit GC; excludes native/GPU allocations",
        workingSet:
          "sum of Chrome process resident working sets, shared pages may be counted multiple times; null when process enumeration failed",
      },
      groups,
      runs,
    },
    null,
    2,
  ) + "\n",
);
const header =
  "| Cards | Renderer | Mean loop FPS | Worst run p95 frame (ms) | Worst run p95 input→submit (ms) | Mean JS heap after GC (MiB) | Chrome working set sum (MiB) |\n| ---: | --- | ---: | ---: | ---: | ---: | ---: |\n";
const table =
  header +
  groups
    .map(
      (g) =>
        `| ${g.count} | ${g.renderer} | ${g.meanFps.toFixed(1)} | ${g.worstRunP95FrameMs.toFixed(1)} | ${g.worstRunP95InputMs.toFixed(1)} | ${g.meanPostGcHeapMiB.toFixed(2)} | ${g.workingSetMiB.length ? g.workingSetMiB.map((v) => v.toFixed(0)).join(" / ") : "unavailable"} |`,
    )
    .join("\n");
writeFileSync(root + "/.local/battlefield-results/table.md", table + "\n");
console.log(table);
