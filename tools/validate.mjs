#!/usr/bin/env node
// OpenTube tube-definition validator.
// Usage: node tools/validate.mjs [tubesDir]
// Exit 0 = all valid. Used by CI and recommended before every tube PR.

import Ajv from "ajv";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const tubesDir = process.argv[2] ?? join(root, "tubes");
const schema = JSON.parse(readFileSync(join(root, "schema/tube.schema.json"), "utf8"));
const basesDoc = JSON.parse(readFileSync(join(root, "schema/bases.json"), "utf8"));
const bases = Object.fromEntries(basesDoc.bases.map((b) => [b.id, b]));
const env = basesDoc.envelope;

const ajv = new Ajv({ allErrors: true, strict: true, strictRequired: false });
const validate = ajv.compile(schema);

function* jsonFiles(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* jsonFiles(p);
    else if (name.endsWith(".json")) yield p;
  }
}

const inRange = (v, [lo, hi]) => v >= lo && v <= hi;

function crossChecks(tube, errs) {
  const base = bases[tube.base];
  if (!base) { errs.push(`base "${tube.base}" not in schema/bases.json`); return; }
  const pinOk = (p) => p === "TC" || (Number.isInteger(p) && p >= 1 && p <= base.pins);
  const badPin = (p, where) => { if (!pinOk(p)) errs.push(`${where}: pin ${p} invalid for base ${base.id} (${base.pins} pins)`); };

  if (tube.heater) {
    if (tube.heater.i_nom_a > env.heater_i_max_a)
      errs.push(`heater i_nom_a ${tube.heater.i_nom_a} exceeds envelope ${env.heater_i_max_a} A`);
    for (const [vStr, w] of Object.entries(tube.heater.wiring ?? {})) {
      const v = Number(vStr);
      if (!inRange(v, env.heater_v)) errs.push(`heater ${v} V outside envelope ${env.heater_v.join("-")} V`);
      for (const p of w["h+"] ?? []) badPin(p, `heater ${vStr}V h+`);
      for (const p of w["h-"] ?? []) badPin(p, `heater ${vStr}V h-`);
      for (const pair of w.link ?? []) pair.forEach((p) => badPin(p, `heater ${vStr}V link`));
    }
  }
  for (const s of tube.sections ?? []) {
    const used = new Map();
    for (const [fn, p] of Object.entries(s.pins)) {
      badPin(p, `section ${s.name} ${fn}`);
      if (used.has(p)) errs.push(`section ${s.name}: pin ${p} assigned to both ${used.get(p)} and ${fn}`);
      used.set(p, fn);
    }
    if (tube.heater?.dh && s.pins.cathode !== undefined)
      errs.push(`section ${s.name}: dh tube must not declare a cathode pin (filament is the cathode)`);
    if (!tube.heater?.dh && !tube.draft && s.pins.cathode === undefined)
      errs.push(`section ${s.name}: cathode pin required for indirectly heated tube`);
  }
  const axisCheck = (ax, where) => {
    if (!ax) return;
    for (const [k, r] of Object.entries(ax)) {
      const [start, stop, step] = r;
      const lim = k === "vg" ? env.grid_v : [0, env.anode_v_max];
      if (!inRange(start, lim) || !inRange(stop, lim)) errs.push(`${where}.${k}: range [${start},${stop}] outside envelope [${lim}]`);
      if (step === 0) errs.push(`${where}.${k}: step must be nonzero`);
      else if (Math.sign(stop - start) !== Math.sign(step) && stop !== start)
        errs.push(`${where}.${k}: step sign does not move start toward stop`);
    }
  };
  (tube.recipes ?? []).forEach((r, i) => {
    if (r.step === "sweep") { axisCheck(r.x, `recipes[${i}].x`); axisCheck(r.series, `recipes[${i}].series`); }
    if (r.i_max_ma && r.i_max_ma > env.anode_i_pulse_max_ma)
      errs.push(`recipes[${i}]: i_max_ma ${r.i_max_ma} exceeds envelope ${env.anode_i_pulse_max_ma} mA`);
  });
}

let failures = 0, count = 0, drafts = 0;
for (const file of jsonFiles(tubesDir)) {
  count++;
  const rel = relative(root, file);
  let tube;
  try { tube = JSON.parse(readFileSync(file, "utf8")); }
  catch (e) { console.error(`FAIL ${rel}: invalid JSON - ${e.message}`); failures++; continue; }
  const errs = [];
  if (!validate(tube)) errs.push(...validate.errors.map((e) => `${e.instancePath || "/"} ${e.message}`));
  crossChecks(tube, errs);
  if (tube.draft) drafts++;
  if (errs.length) { failures++; console.error(`FAIL ${rel}\n  - ${errs.join("\n  - ")}`); }
  else console.log(`ok   ${rel}${tube.draft ? " (draft)" : ""}${tube.meta?.verified ? "" : " [unverified]"}`);
}
console.log(`\n${count} definitions checked, ${drafts} draft(s), ${failures} failure(s)`);
process.exit(failures ? 1 : 0);
