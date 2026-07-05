// OpenTube mock device.
// Speaks the same REST + WebSocket protocol as the real firmware
// (docs/api.md) so the web app can be developed with zero hardware.
//   node server.mjs            -> http://localhost:8090
//   node server.mjs --port N

import { createServer } from "node:http";
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocketServer } from "ws";
import { buildModel, fakeLeakages } from "./model.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const PORT = Number(process.argv[process.argv.indexOf("--port") + 1]) || 8090;

function loadTubes() {
  const dir = join(root, "tubes");
  const all = readdirSync(dir, { recursive: true })
    .filter((f) => String(f).endsWith(".json"))
    .map((f) => JSON.parse(readFileSync(join(dir, String(f)), "utf8")));
  return new Map(all.map((t) => [t.id, t]));
}
let tubes = loadTubes();
const bases = JSON.parse(readFileSync(join(root, "schema/bases.json"), "utf8"));

const json = (res, code, body) => {
  res.writeHead(code, { "content-type": "application/json", "access-control-allow-origin": "*" });
  res.end(JSON.stringify(body));
};

const server = createServer((req, res) => {
  const url = new URL(req.url, "http://x");
  if (url.pathname === "/api/tubes") {
    tubes = loadTubes(); // hot-reload definitions while hacking
    return json(res, 200, [...tubes.values()].map((t) => ({
      id: t.id, name: t.name, aliases: t.aliases ?? [], base: t.base,
      type: t.type, draft: !!t.draft, verified: !!t.meta?.verified,
      datasheet: t.meta?.datasheet ?? null,
      heater: t.heater
        ? { v: Object.keys(t.heater.wiring ?? {}), i_a: t.heater.i_nom_a, dh: !!t.heater.dh }
        : null,
    })));
  }
  const m = url.pathname.match(/^\/api\/tubes\/([a-z0-9_-]+)$/);
  if (m) {
    const t = tubes.get(m[1]);
    return t ? json(res, 200, t) : json(res, 404, { error: "unknown tube" });
  }
  if (url.pathname === "/api/bases") return json(res, 200, bases);
  if (url.pathname === "/api/device") {
    return json(res, 200, { device: "mock", fw: "0.1.0-mock", schema: 2, state: "READY" });
  }
  json(res, 404, { error: "not found" });
});

const wss = new WebSocketServer({ server, path: "/ws" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const send = (ws, obj) => ws.readyState === 1 && ws.send(JSON.stringify(obj));

wss.on("connection", (ws) => {
  send(ws, { type: "hello", device: "mock", fw: "0.1.0-mock" });
  let running = false;
  ws.on("message", async (raw) => {
    let msg;
    try { msg = JSON.parse(raw); } catch { return send(ws, { type: "error", error: "bad json" }); }
    if (msg.type !== "run") return;
    if (running) return send(ws, { type: "error", error: "busy" });
    const tube = tubes.get(msg.tubeId);
    if (!tube) return send(ws, { type: "error", error: "unknown tube" });
    if (tube.draft) return send(ws, { type: "error", error: "draft definitions cannot be run" });
    if (!tube.meta?.verified && !msg.confirmUnverified)
      return send(ws, { type: "confirm", reason: "unverified", message: "Definition is unverified - confirm pinout against the datasheet, then re-run with confirmUnverified:true" });
    running = true;
    try { await runRecipes(ws, tube, msg.quality); } finally { running = false; }
  });
});

async function runRecipes(ws, tube, quality) {
  quality = quality ?? +(0.82 + Math.random() * 0.28).toFixed(3); // simulated wear
  const model = buildModel(tube, quality);
  const leak = fakeLeakages(quality);
  const sections = tube.sections;
  const verdictItems = [];
  const perSection = {}; // section -> {ia_pct, gm_pct}

  for (const st of ["PIN_CHECK", "HEATING"]) { send(ws, { type: "status", state: st }); await sleep(120); }
  send(ws, { type: "status", state: "READY" });

  for (let i = 0; i < tube.recipes.length; i++) {
    const r = tube.recipes[i];
    send(ws, { type: "step", index: i, step: r.step });
    switch (r.step) {
      case "shorts": {
        await sleep(80);
        send(ws, { type: "result", stepIndex: i, data: { pass: true, pairs_checked: 15 } });
        verdictItems.push({ label: "Shorts", value: "none", pass: true });
        break;
      }
      case "heaterSoak": {
        send(ws, { type: "result", stepIndex: i, data: { soaked_s: tube.heater.soak_s, i_a: tube.heater.i_nom_a * (0.97 + Math.random() * 0.06) } });
        break;
      }
      case "hkLeakage": {
        await sleep(60);
        const pass = leak.hk_ua <= r.max_ua;
        send(ws, { type: "result", stepIndex: i, data: { ua: leak.hk_ua, max_ua: r.max_ua, pass } });
        verdictItems.push({ label: "H-K leakage", value: `${leak.hk_ua} uA`, pass });
        break;
      }
      case "gridLeakage": {
        await sleep(60);
        const pass = leak.grid_ua <= r.max_ua;
        send(ws, { type: "result", stepIndex: i, data: { ua: leak.grid_ua, max_ua: r.max_ua, pass } });
        verdictItems.push({ label: "Grid leakage", value: `${leak.grid_ua} uA`, pass });
        break;
      }
      case "staticPoint": {
        for (const s of sections) {
          const op = { va: r.va, vg: r.vg ?? 0, vg2: r.vg2 };
          const bal = sectionSkew(s, sections, quality);
          const ia = model.ia(op) * bal;
          const gm = model.gm(op) * bal;
          const iaPct = Math.round((100 * ia) / r.nominal.ia_ma);
          const gmPct = r.nominal.gm_ma_v ? Math.round((100 * gm) / r.nominal.gm_ma_v) : null;
          perSection[s.name] = { iaPct, gmPct };
          await sleep(90);
          send(ws, { type: "result", stepIndex: i, section: s.name,
            data: { ia_ma: +ia.toFixed(2), gm_ma_v: +gm.toFixed(2), ia_pct: iaPct, gm_pct: gmPct, good_pct: r.good_pct } });
          verdictItems.push({ label: `Ia ${s.name}`, value: `${iaPct}% of nominal`, pass: iaPct >= r.good_pct });
          if (gmPct != null) verdictItems.push({ label: `gm ${s.name}`, value: `${gmPct}% of nominal`, pass: gmPct >= r.good_pct });
        }
        break;
      }
      case "gmDelta": {
        for (const s of sections) {
          const bal = sectionSkew(s, sections, quality);
          const op = { va: r.va, vg: r.vg, vg2: r.vg2 };
          const i1 = model.ia({ ...op, vg: r.vg - r.delta_vg / 2 });
          const i2 = model.ia({ ...op, vg: r.vg + r.delta_vg / 2 });
          const gm = ((i2 - i1) / r.delta_vg) * bal;
          await sleep(60);
          send(ws, { type: "result", stepIndex: i, section: s.name, data: { gm_ma_v: +gm.toFixed(2), method: "two-point" } });
        }
        break;
      }
      case "sweep": {
        const [xk, xr] = Object.entries(r.x)[0];
        const seriesEntries = r.series ? expand(Object.entries(r.series)[0][1]).map((v) => ({ k: Object.keys(r.series)[0], v })) : [{ k: null, v: null }];
        for (const s of sections) {
          const bal = sectionSkew(s, sections, quality);
          for (const se of seriesEntries) {
            const label = se.k ? `${se.k}=${se.v}` : "trace";
            for (const x of expand(xr)) {
              const op = { va: 0, vg: 0, ...(r.fixed ?? {}), [xk]: x };
              if (se.k) op[se.k] = se.v;
              let ia = model.ia(op) * bal;
              const clamp = r.i_max_ma ?? 1000;
              if (ia > clamp) ia = clamp; // engine compliance clamp
              send(ws, { type: "point", stepIndex: i, section: s.name, series: label,
                x, ia_ma: +ia.toFixed(3), ig2_ma: +((model.ig2(op) || 0) * bal).toFixed(3) });
              await sleep(4);
            }
          }
          send(ws, { type: "result", stepIndex: i, section: s.name, data: { done: true } });
        }
        break;
      }
      case "emissionSag": {
        const sag = +((1 - quality) * 60 * Math.random()).toFixed(1);
        const pass = sag <= r.max_ia_drop_pct;
        await sleep(150);
        send(ws, { type: "result", stepIndex: i, data: { ia_drop_pct: sag, max: r.max_ia_drop_pct, pass } });
        verdictItems.push({ label: "Emission sag", value: `${sag}%`, pass });
        break;
      }
      case "balance": {
        const vals = Object.values(perSection).map((p) => p.iaPct).filter((v) => v != null);
        if (vals.length >= 2) {
          const dev = Math.round(((Math.max(...vals) - Math.min(...vals)) / Math.max(...vals)) * 100);
          const pass = dev <= r.max_dev_pct;
          send(ws, { type: "result", stepIndex: i, data: { dev_pct: dev, max: r.max_dev_pct, pass } });
          verdictItems.push({ label: "Section balance", value: `${dev}% deviation`, pass });
        }
        break;
      }
    }
  }
  const fails = verdictItems.filter((v) => !v.pass).length;
  const iaP = Object.values(perSection).map((p) => p.iaPct);
  const weak = iaP.some((p) => p < 85);
  const overall = fails > 0 ? "BAD" : weak ? "WEAK" : "GOOD";
  send(ws, { type: "verdict", overall, quality_sim: quality, items: verdictItems });
  send(ws, { type: "status", state: "IDLE" });
}

// deterministic-ish small skew between sections so balance/matching views have signal
function sectionSkew(s, sections, quality) {
  if (sections.length < 2) return 1;
  const idx = sections.indexOf(s);
  return 1 + (idx === 0 ? 1 : -1) * (1 - quality) * 0.15;
}

function expand([start, stop, step]) {
  const out = [];
  const n = Math.floor(Math.abs((stop - start) / step)) + 1;
  for (let i = 0; i < n; i++) out.push(+(start + i * step).toFixed(4));
  return out;
}

server.listen(PORT, () => console.log(`OpenTube mock device on http://localhost:${PORT}  (ws: /ws)`));
