import { chromium } from "../../.local/xmage-browser/node_modules/playwright/index.mjs";
import { spawn, execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import os from "node:os";
import assert from "node:assert/strict";
const root = fileURLToPath(new URL("../../", import.meta.url)),
  out = root + "/.local/battlefield-results";
mkdirSync(out, { recursive: true });
const server = spawn(
  process.execPath,
  [fileURLToPath(new URL("serve.mjs", import.meta.url))],
  { cwd: root, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] },
);
let serverError = "";
server.stderr.on("data", (b) => (serverError += b));
const base = "http://127.0.0.1:5292";
let browser;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function processMemory(ids) {
  if (process.platform !== "win32") return null;
  try {
    const code = `Get-Process -Id ${ids.join(",")} -ErrorAction SilentlyContinue | Select-Object Id,ProcessName,WorkingSet64,PrivateMemorySize64 | ConvertTo-Json -Compress`;
    const text = execFileSync(
      "powershell.exe",
      ["-NoProfile", "-Command", code],
      { windowsHide: true, encoding: "utf8" },
    ).trim();
    const values = JSON.parse(text);
    return Array.isArray(values) ? values : [values];
  } catch {
    return null;
  }
}
const results = [];
try {
  for (let n = 0; n < 50; n++) {
    try {
      if ((await fetch(base)).ok) break;
    } catch {}
    if (server.exitCode !== null) throw Error(serverError);
    await sleep(100);
  }
  browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--enable-precise-memory-info"],
  });
  const global = await browser.newBrowserCDPSession();
  const system = await global.send("SystemInfo.getInfo");
  const metadata = {
    recordedAt: new Date().toISOString(),
    browser: browser.version(),
    mode: "headless Chrome, installed stable channel",
    viewport: { width: 1360, height: 1000 },
    deviceScaleFactor: 1,
    scene: { width: 1280, height: 720 },
    os: os.release(),
    platform: os.platform(),
    cpu: os.cpus()[0]?.model,
    logicalCores: os.cpus().length,
    totalMemoryGiB: os.totalmem() / 2 ** 30,
    gpu: system.gpu,
    flags: ["--enable-precise-memory-info"],
    pixiVersion: JSON.parse(
      readFileSync(
        new URL("node_modules/pixi.js/package.json", import.meta.url),
      ),
    ).version,
    warmupMs: 1000,
    sampleDurationMs: 3200,
    repeats: 2,
  };
  const quick = process.argv.includes("--quick");
  const resultFile = quick ? "/results-quick.json" : "/results.json";
  const counts = quick ? [24] : [24, 120, 480, 1200];
  const repeats = quick ? 1 : 2;
  for (let rep = 0; rep < repeats; rep++)
    for (const count of counts) {
      const modes =
        rep % 2 ? ["pixi", "canvas", "dom"] : ["dom", "canvas", "pixi"];
      for (const renderer of modes) {
        const context = await browser.newContext({
          viewport: metadata.viewport,
          deviceScaleFactor: 1,
        });
        const page = await context.newPage();
        const errors = [];
        page.on("pageerror", (e) => errors.push(e.message));
        await page.goto(base, { waitUntil: "load" });
        await page.waitForFunction(() => window.bench?.ready);
        const cdp = await context.newCDPSession(page);
        await cdp.send("Performance.enable");
        await cdp.send("HeapProfiler.collectGarbage");
        const before = (await cdp.send("Performance.getMetrics")).metrics.find(
          (m) => m.name === "JSHeapUsedSize",
        ).value;
        const setup = await page.evaluate(
          async ({ renderer, count }) => window.bench.start(renderer, count),
          { renderer, count },
        );
        await sleep(1000);
        await cdp.send("HeapProfiler.collectGarbage");
        await page.evaluate(() => window.bench.reset());
        const began = Date.now(),
          heapSamples = [];
        let interactions = 0;
        while (Date.now() - began < 3200) {
          const probe = await page.evaluate(() => window.bench.probe());
          await page.mouse.move(probe.x + (interactions % 2 ? 2 : -2), probe.y);
          if (interactions % 3 === 0) await page.mouse.click(probe.x, probe.y);
          heapSamples.push(
            await page.evaluate(() => performance.memory?.usedJSHeapSize ?? 0),
          );
          interactions++;
          await sleep(90);
        }
        const metrics = await page.evaluate(() => window.bench.report());
        const sequenceBefore = metrics.sequence;
        await page
          .getByRole("button", {
            name: "Pass priority (synthetic command)",
            exact: true,
          })
          .click();
        await sleep(50);
        const final = await page.evaluate(() => window.bench.report());
        assert.equal(final.commands, 1);
        assert.equal(final.sequence, sequenceBefore);
        assert.ok(await page.evaluate(() => window.bench.assertState()));
        assert.ok(final.selected >= 0, "Pointer click must hit a card");
        assert.ok(
          final.latencies.every((x) => x.trusted),
          "Use real browser input events",
        );
        assert.deepEqual(errors, []);
        await cdp.send("HeapProfiler.collectGarbage");
        const after = (await cdp.send("Performance.getMetrics")).metrics.find(
          (m) => m.name === "JSHeapUsedSize",
        ).value;
        const processes = (await global.send("SystemInfo.getProcessInfo"))
          .processInfo;
        const memory = processMemory(processes.map((p) => p.id));
        const result = {
          renderer,
          count,
          repeat: rep,
          ...setup,
          ...metrics,
          jsHeapBeforeBytes: before,
          jsHeapAfterGcBytes: after,
          jsHeapRetainedDeltaBytes: after - before,
          jsHeapSamplePeakBytes: Math.max(...heapSamples),
          processMemory: memory,
          chromeWorkingSetSumBytes:
            memory?.reduce((n, p) => n + p.WorkingSet64, 0) ?? null,
          chromePrivateSumBytes:
            memory?.reduce((n, p) => n + p.PrivateMemorySize64, 0) ?? null,
          errors,
          checks: {
            trustedInput: true,
            selection: true,
            snapshotUnchanged: true,
            explicitPriorityCommand: true,
          },
        };
        results.push(result);
        writeFileSync(
          out + resultFile,
          JSON.stringify({ metadata, results }, null, 2),
        );
        if (rep === 0 && count === 120)
          await page.screenshot({
            path: out + "/" + renderer + "-120.png",
            fullPage: true,
          });
        console.log(
          JSON.stringify({
            renderer,
            count,
            rep,
            fps: +metrics.fps.toFixed(1),
            frameP95Ms: metrics.frameP95Ms,
            inputP95Ms: metrics.eventToRenderP95Ms,
            heapMiB: +(after / 2 ** 20).toFixed(2),
            gpu: setup.gpu,
          }),
        );
        await context.close();
      }
    }
  console.log(
    "PASS rendering, trusted hover/click, manual priority and immutable snapshot checks. Results: " +
      out +
      resultFile,
  );
} finally {
  await browser?.close();
  server.kill();
}
