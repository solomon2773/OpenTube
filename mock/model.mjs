// Simplified emission models for the mock device.
// NOT a physics reference - just plausible curves calibrated so that the
// tube's own nominal operating point reproduces its nominal Ia.
// Real hardware replaces all of this.

const LIM = (x) => Math.max(0, x);

export function buildModel(tube, quality = 1.0) {
  const sp = (tube.recipes ?? []).find((r) => r.step === "staticPoint");
  const nom = sp?.nominal ?? { ia_ma: 10 };
  const mu = nom.mu ?? defaultMu(tube.type);
  const kind = kindOf(tube.type);

  let P; // perveance, mA / V^1.5
  let m;
  if (kind === "diode") {
    P = nom.ia_ma / Math.pow(LIM(sp?.va ?? 30), 1.5);
  } else if (kind === "triode") {
    P = nom.ia_ma / Math.pow(LIM((sp?.va ?? 250) + mu * (sp?.vg ?? 0)), 1.5);
  } else {
    // pentode-ish: cathode current set by g2 and g1, plate share via soft knee
    const knee = 30, mug2 = 8;
    const drive = LIM((sp?.vg2 ?? 250) + mug2 * (sp?.vg ?? 0));
    P = nom.ia_ma / (Math.pow(drive, 1.5) * Math.tanh((sp?.va ?? 250) / knee));
    m = pentodeModel(P * quality, mug2, knee, quality);
    return calibrateGm(m, sp, nom, quality);
  }
  P *= quality;

  if (kind === "diode") {
    return {
      ia: ({ va }) => P * Math.pow(LIM(va), 1.5),
      ig2: () => 0,
      gm: () => 0,
    };
  }
  m = {
    ia: ({ va, vg }) => P * Math.pow(LIM(va + mu * vg), 1.5),
    ig2: () => 0,
    gm({ va, vg }) {
      const d = 0.1;
      return (this.ia({ va, vg: vg + d }) - this.ia({ va, vg: vg - d })) / (2 * d);
    },
  };
  return calibrateGm(m, sp, nom, quality);
}

// Scale reported gm so the nominal operating point reproduces nominal gm
// (the crude emission law gets Ia right by construction but not dIa/dVg).
function calibrateGm(m, sp, nom, quality) {
  if (!nom.gm_ma_v || !sp) return m;
  const raw = m.gm({ va: sp.va, vg: sp.vg ?? 0, vg2: sp.vg2 });
  if (!(raw > 0)) return m;
  const k = nom.gm_ma_v / (raw / quality); // remove quality from raw, reapply once
  return { ...m, gm: (o) => m.gm(o) * k };
}

function pentodeModel(P, mug2, knee, quality) {
  const ik = ({ vg, vg2 }) => P * Math.pow(LIM((vg2 ?? 250) + mug2 * (vg ?? 0)), 1.5);
  return {
    ia: (o) => ik(o) * Math.tanh(LIM(o.va) / knee),
    ig2: (o) => ik(o) * (1 - Math.tanh(LIM(o.va) / knee)) * 0.9,
    gm(o) {
      const d = 0.1;
      return (this.ia({ ...o, vg: o.vg + d }) - this.ia({ ...o, vg: o.vg - d })) / (2 * d);
    },
  };
}

function kindOf(type) {
  if (type === "rectifier" || type === "diode" || type === "dual-diode") return "diode";
  if (type === "triode" || type === "dual-triode") return "triode";
  return "pentode";
}
function defaultMu(type) {
  return type === "triode" || type === "dual-triode" ? 20 : 8;
}

// Small per-run leakage numbers: usually passing, occasionally interesting.
export function fakeLeakages(quality) {
  const bad = quality < 0.9;
  return {
    hk_ua: +(Math.random() * (bad ? 40 : 6)).toFixed(2),
    grid_ua: +(Math.random() * (bad ? 4 : 0.4)).toFixed(3),
  };
}
