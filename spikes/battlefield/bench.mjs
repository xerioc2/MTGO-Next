import {
  Application,
  Container,
  Sprite,
  Texture,
  Graphics,
} from "./node_modules/pixi.js/dist/pixi.mjs";
const W = 1280,
  H = 720,
  CW = 120,
  CH = 168;
const stage = document.querySelector("#stage"),
  status = document.querySelector("#status"),
  inspect = document.querySelector("#inspect");
const palettes = [
  "#4c7956",
  "#517597",
  "#846484",
  "#a56a46",
  "#a3a17a",
  "#647c79",
];
const textures = palettes.map((color, i) => {
  const c = document.createElement("canvas");
  c.width = CW;
  c.height = CH;
  const g = c.getContext("2d");
  g.fillStyle = "#13251d";
  g.fillRect(0, 0, CW, CH);
  g.strokeStyle = "#bacfa0";
  g.lineWidth = 3;
  g.strokeRect(2, 2, CW - 4, CH - 4);
  g.fillStyle = color;
  g.fillRect(8, 28, 104, 80);
  g.fillStyle = "#f2f5e4";
  g.font = "bold 12px sans-serif";
  g.fillText("Test permanent " + i, 8, 18);
  g.font = "44px sans-serif";
  g.fillText(["◇", "✦", "○", "△", "✧", "□"][i], 40, 83);
  g.font = "11px sans-serif";
  g.fillText("Synthetic ability", 9, 127);
  g.fillText("Counter " + i, 9, 143);
  g.fillText(i + 1 + " / " + (i + 2), 82, 158);
  return { canvas: c, url: c.toDataURL() };
});
const imageAssets = await Promise.all(
  textures.map(async (t) => {
    const i = new Image();
    i.src = t.url;
    await i.decode();
    return i;
  }),
);
let active = null,
  frame = 0,
  last = 0,
  frames = [],
  costs = [],
  latencies = [],
  pending = [],
  commands = [],
  selected = -1,
  hovered = -1,
  ready = false;
let snapshot = null,
  visual = [],
  eventSerial = 0,
  framesSinceInput = 0,
  disposed = false;
function frozenSnapshot(count, sequence = 1) {
  return Object.freeze({
    sequence,
    priority: "viewer",
    legalActions: Object.freeze(["pass"]),
    cards: Object.freeze(
      Array.from({ length: count }, (_, id) =>
        Object.freeze({
          id,
          kind: id % 6,
          tapped: id % 9 === 0,
          zone:
            id >= count - Math.min(10, (count / 3) | 0)
              ? "hand"
              : "battlefield",
        }),
      ),
    ),
  });
}
function layout(cards) {
  const n = cards.filter((c) => c.zone === "battlefield").length,
    half = Math.ceil(n / 2),
    ratio = (W - 80) / (H * 0.34),
    cols = Math.ceil(Math.sqrt((half * ratio * CH) / CW)),
    rows = Math.ceil(half / cols),
    scale = Math.min(1, (W - 80) / cols / CW, (H * 0.34) / rows / CH) * 0.92;
  return cards.map((c, i) => {
    if (c.zone === "hand") {
      const hand = cards.length - n,
        k = i - n,
        angle = (k - (hand - 1) / 2) * 0.035;
      return {
        x: W / 2 - hand * 34 + k * 68,
        y: 548 + Math.abs(k - (hand - 1) / 2) * 3,
        scale: 0.79,
        angle,
        hand: true,
      };
    }
    const side = i >= half ? 1 : 0,
      j = i % half;
    return {
      x: 40 + (j % cols) * ((W - 80) / cols),
      y: 24 + side * 270 + Math.floor(j / cols) * ((H * 0.34) / rows),
      scale,
      angle: 0,
      hand: false,
    };
  });
}
function hit(x, y) {
  for (let i = visual.length - 1; i >= 0; i--) {
    const v = visual[i],
      dx = x - v.x,
      dy = y - v.y,
      co = Math.cos(-v.angle),
      si = Math.sin(-v.angle),
      rx = dx * co - dy * si,
      ry = dx * si + dy * co;
    if (rx >= 0 && rx < CW * v.scale && ry >= 0 && ry < CH * v.scale) return i;
  }
  return -1;
}
const svgNS = "http://www.w3.org/2000/svg";
class DomRenderer {
  async init(cards) {
    this.layer = document.createElement("div");
    this.layer.className = "dom-layer";
    this.nodes = cards.map((c) => {
      const b = document.createElement("button");
      b.className = "card";
      b.setAttribute("aria-label", "Inspect synthetic card " + c.id);
      b.dataset.cardId = c.id;
      const img = new Image();
      img.src = textures[c.kind].url;
      img.alt = "";
      b.append(img);
      this.layer.append(b);
      return b;
    });
    stage.prepend(this.layer);
    this.svg = document.createElementNS(svgNS, "svg");
    this.svg.setAttribute("width", W);
    this.svg.setAttribute("height", H);
    this.svg.style.cssText = "position:absolute;inset:0;pointer-events:none";
    this.paths = Array.from({ length: 8 }, () => {
      const p = document.createElementNS(svgNS, "path");
      p.setAttribute("stroke", "#efb566");
      p.setAttribute("fill", "none");
      p.setAttribute("stroke-width", "2");
      this.svg.append(p);
      return p;
    });
    stage.append(this.svg);
  }
  draw(poses, lines) {
    for (let i = 0; i < poses.length; i++) {
      const p = poses[i],
        node = this.nodes[i];
      node.style.transform = `translate(${p.x}px,${p.y}px) rotate(${p.angle}rad) scale(${p.scale})`;
      node.classList.toggle("selection", i === selected || i === hovered);
    }
    lines.forEach((l, i) =>
      this.paths[i].setAttribute(
        "d",
        `M${l[0]} ${l[1]} Q${l[2]} ${l[1] - 30} ${l[2]} ${l[3]}`,
      ),
    );
  }
  destroy() {
    this.layer.remove();
    this.svg.remove();
  }
}
class CanvasRenderer {
  async init() {
    this.canvas = document.createElement("canvas");
    this.canvas.width = W;
    this.canvas.height = H;
    stage.prepend(this.canvas);
    this.g = this.canvas.getContext("2d", { alpha: true });
  }
  draw(poses, lines) {
    const g = this.g;
    g.clearRect(0, 0, W, H);
    poses.forEach((p, i) => {
      g.save();
      g.translate(p.x, p.y);
      g.rotate(p.angle);
      g.scale(p.scale, p.scale);
      g.drawImage(imageAssets[snapshot.cards[i].kind], 0, 0);
      if (i === selected || i === hovered) {
        g.strokeStyle = "#fbe86a";
        g.lineWidth = 4;
        g.strokeRect(0, 0, CW, CH);
      }
      g.restore();
    });
    g.strokeStyle = "#efb566";
    g.lineWidth = 2;
    g.beginPath();
    for (const l of lines) {
      g.moveTo(l[0], l[1]);
      g.quadraticCurveTo(l[2], l[1] - 30, l[2], l[3]);
    }
    g.stroke();
  }
  destroy() {
    this.canvas.remove();
  }
}
class PixiRenderer {
  async init(cards) {
    this.app = new Application();
    await this.app.init({
      width: W,
      height: H,
      preference: "webgl",
      resolution: 1,
      antialias: true,
      backgroundAlpha: 0,
      autoStart: false,
    });
    this.app.stop();
    stage.prepend(this.app.canvas);
    this.textures = textures.map((t) => Texture.from(t.canvas));
    this.sprites = cards.map((c) => {
      const s = new Sprite(this.textures[c.kind]);
      s.eventMode = "none";
      this.app.stage.addChild(s);
      return s;
    });
    this.overlay = new Graphics();
    this.app.stage.addChild(this.overlay);
    this.backend = this.app.renderer.constructor.name;
    const gl = this.app.renderer.gl;
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    this.gpu = ext
      ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
      : gl.getParameter(gl.RENDERER);
  }
  draw(poses, lines) {
    poses.forEach((p, i) => {
      const s = this.sprites[i];
      s.position.set(p.x, p.y);
      s.scale.set(p.scale);
      s.rotation = p.angle;
      s.tint = i === selected || i === hovered ? 0xffffaa : 0xffffff;
    });
    const g = this.overlay;
    g.clear();
    for (const l of lines)
      g.moveTo(l[0], l[1]).quadraticCurveTo(l[2], l[1] - 30, l[2], l[3]);
    g.stroke({ color: 0xefb566, width: 2 });
    this.app.render();
  }
  destroy() {
    this.app.destroy(true, { children: true, texture: false });
    for (const t of this.textures) t.destroy(true);
  }
}
function input(e) {
  if (!ready) return;
  const started = performance.now();
  const rect = stage.getBoundingClientRect();
  const id = hit(e.clientX - rect.left, e.clientY - rect.top);
  if (e.type === "pointerdown") selected = id;
  else hovered = id;
  inspect.style.display = id < 0 ? "none" : "block";
  if (id >= 0)
    inspect.firstElementChild.src = textures[snapshot.cards[id].kind].url;
  pending.push({
    serial: ++eventSerial,
    handlerMs: performance.now() - started,
    receivedAt: started,
    eventTimestamp: e.timeStamp,
    trusted: e.isTrusted,
    type: e.type,
  });
  if (pending.length > 512) pending.shift();
}
stage.addEventListener("pointermove", input);
stage.addEventListener("pointerdown", input);
document.querySelector("#priority").addEventListener("click", (e) => {
  commands.push({
    id: commands.length + 1,
    expectedSequence: snapshot.sequence,
    actionId: "pass",
  });
  if (commands.length > 256) commands.shift();
  pending.push({
    serial: ++eventSerial,
    receivedAt: performance.now(),
    eventTimestamp: e.timeStamp,
    trusted: e.isTrusted,
    type: "priority",
    handlerMs: 0,
  });
});
function tick(now) {
  if (disposed) return;
  const began = performance.now();
  if (last) frames.push(now - last);
  last = now;
  frame++;
  // Interactive inspection is bounded too; measured runs never reach this limit.
  if (frame % 5000 === 0) {
    frames = frames.slice(-5000);
    costs = costs.slice(-5000);
    latencies = latencies.slice(-5000);
  }
  const positions = layoutCache.map((p, i) => ({
    ...p,
    x: p.x + Math.sin(now * 0.001 + i) * 3,
    y: p.y + Math.cos(now * 0.001 + i) * 2,
    angle:
      p.angle +
      (snapshot.cards[i].tapped ? 0.09 : 0) +
      Math.sin(now * 0.0015 + i) * 0.012,
  }));
  visual = positions;
  const lines = Array.from({ length: 8 }, (_, i) => {
    const a = positions[(i * 7) % positions.length],
      b = positions[(i * 7 + 9) % positions.length];
    return [
      a.x + (CW * a.scale) / 2,
      a.y + (CH * a.scale) / 2,
      b.x + (CW * b.scale) / 2,
      b.y + (CH * b.scale) / 2,
    ];
  });
  active.draw(positions, lines);
  costs.push(performance.now() - began);
  if (pending.length) {
    const toRecord = pending;
    pending = [];
    for (const item of toRecord)
      latencies.push({
        ...item,
        handlerToRenderMs: performance.now() - item.receivedAt,
        eventToRenderMs: performance.now() - item.eventTimestamp,
      });
    framesSinceInput++;
  }
  requestAnimationFrame(tick);
}
let layoutCache = [];
function percentile(a, p) {
  const sorted = [...a].sort((x, y) => x - y);
  return sorted.length
    ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))]
    : null;
}
async function start(renderer, count) {
  document.querySelector("#renderer").value = renderer;
  document.querySelector("#count").value = String(count);
  disposed = true;
  ready = false;
  await new Promise((r) => requestAnimationFrame(r));
  active?.destroy();
  snapshot = frozenSnapshot(count);
  layoutCache = layout(snapshot.cards);
  frames = [];
  costs = [];
  latencies = [];
  pending = [];
  commands = [];
  frame = 0;
  last = 0;
  selected = -1;
  hovered = -1;
  inspect.style.display = "none";
  active =
    renderer === "dom"
      ? new DomRenderer()
      : renderer === "canvas"
        ? new CanvasRenderer()
        : new PixiRenderer();
  const begin = performance.now();
  await active.init(snapshot.cards);
  const setupMs = performance.now() - begin;
  disposed = false;
  requestAnimationFrame(tick);
  ready = true;
  status.textContent = `${renderer} · ${count} cards · sequence ${snapshot.sequence}`;
  return {
    setupMs,
    backend: active.backend ?? renderer,
    gpu: active.gpu ?? null,
  };
}
function reset() {
  frames = [];
  costs = [];
  latencies = [];
  frame = 0;
  last = 0;
}
function report() {
  const total = frames.reduce((a, b) => a + b, 0);
  return {
    frameSamples: frames.length,
    fps: (frames.length * 1000) / total,
    frameP50Ms: percentile(frames, 0.5),
    frameP95Ms: percentile(frames, 0.95),
    frameMaxMs: Math.max(...frames),
    framesOver25Ms: frames.filter((x) => x > 25).length,
    drawP50Ms: percentile(costs, 0.5),
    drawP95Ms: percentile(costs, 0.95),
    inputCount: latencies.length,
    eventToRenderP50Ms: percentile(
      latencies.map((x) => x.eventToRenderMs),
      0.5,
    ),
    eventToRenderP95Ms: percentile(
      latencies.map((x) => x.eventToRenderMs),
      0.95,
    ),
    handlerToRenderP95Ms: percentile(
      latencies.map((x) => x.handlerToRenderMs),
      0.95,
    ),
    latencies,
    selected,
    hovered,
    sequence: snapshot.sequence,
    commands: commands.length,
    jsHeapBytes: performance.memory?.usedJSHeapSize ?? null,
    domNodes: document.querySelectorAll("*").length,
  };
}
window.bench = {
  start,
  reset,
  report,
  get ready() {
    return ready;
  },
  hit,
  probe() {
    const v = visual.at(-1);
    return {
      x: 24 + v.x + (CW * v.scale) / 2,
      y: stage.getBoundingClientRect().top + v.y + (CH * v.scale) / 2,
    };
  },
  assertState() {
    return (
      Object.isFrozen(snapshot) &&
      snapshot.sequence === 1 &&
      snapshot.priority === "viewer" &&
      Object.isFrozen(snapshot.cards) &&
      snapshot.cards.every(Object.isFrozen)
    );
  },
};
document.querySelector("#restart").onclick = async () => {
  await start(
    document.querySelector("#renderer").value,
    Number(document.querySelector("#count").value),
  );
  document.querySelector("#result").textContent =
    "Scene ready. Metrics via window.bench; hover/click to inspect.";
};
document.querySelector("#restart").click();
