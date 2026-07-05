import { useEffect, useRef, useState } from "preact/hooks";
import { datasheetUrl, openWs, type TubeSummary, type VerdictItem, type WsMsg } from "../api";
import { CurveChart, type CurveData } from "./CurveChart";

export interface CompletedRun {
  ts: number;
  tubeId: string;
  tubeName: string;
  overall: "GOOD" | "WEAK" | "BAD";
  items: VerdictItem[];
  sectionPct: Record<string, { ia_pct?: number; gm_pct?: number }>;
  curves: CurveData;
  xLabel: string;
}

interface StepState { index: number; step: string; done: boolean }

export function RunPanel(props: { tube: TubeSummary; onComplete: (run: CompletedRun) => void }) {
  const [status, setStatus] = useState("idle");
  const [steps, setSteps] = useState<StepState[]>([]);
  const [verdict, setVerdict] = useState<{ overall: "GOOD" | "WEAK" | "BAD"; items: VerdictItem[] } | null>(null);
  const [confirmMsg, setConfirmMsg] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  // point store lives in a ref; a throttle interval bumps `tick` to redraw
  const store = useRef(new Map<string, Map<number, number>>());
  const dirty = useRef(false);
  const sectionPct = useRef<Record<string, { ia_pct?: number; gm_pct?: number }>>({});
  const xLabel = useRef("Va (V)");
  const ws = useRef<WebSocket | null>(null);

  useEffect(() => {
    const iv = setInterval(() => {
      if (dirty.current) { dirty.current = false; setTick((t) => t + 1); }
    }, 120);
    return () => { clearInterval(iv); ws.current?.close(); };
  }, []);

  // reset when tube changes
  useEffect(() => { reset(); }, [props.tube.id]);

  function reset() {
    store.current = new Map();
    sectionPct.current = {};
    setSteps([]); setVerdict(null); setConfirmMsg(null); setError(null); setStatus("idle");
  }

  function start(confirmUnverified = false) {
    reset();
    setRunning(true);
    ws.current?.close();
    ws.current = openWs(onMsg, () => {
      ws.current?.send(JSON.stringify({ type: "run", tubeId: props.tube.id, confirmUnverified }));
    });
  }

  function onMsg(m: WsMsg) {
    switch (m.type) {
      case "status": setStatus(m.state); break;
      case "confirm": setConfirmMsg(m.message); setRunning(false); break;
      case "error": setError(m.error); setRunning(false); break;
      case "step":
        setSteps((s) => [...s.map((x) => ({ ...x, done: true })), { index: m.index, step: m.step, done: false }]);
        break;
      case "point": {
        const key = `${m.section} ${m.series}`;
        if (!store.current.has(key)) store.current.set(key, new Map());
        store.current.get(key)!.set(m.x, m.ia_ma);
        dirty.current = true;
        break;
      }
      case "result": {
        const d = m.data as { ia_pct?: number; gm_pct?: number };
        if (m.section && (d.ia_pct !== undefined || d.gm_pct !== undefined)) {
          sectionPct.current[m.section] = {
            ia_pct: d.ia_pct ?? sectionPct.current[m.section]?.ia_pct,
            gm_pct: d.gm_pct ?? sectionPct.current[m.section]?.gm_pct,
          };
        }
        break;
      }
      case "verdict": {
        setVerdict({ overall: m.overall, items: m.items });
        setSteps((s) => s.map((x) => ({ ...x, done: true })));
        setRunning(false);
        props.onComplete({
          ts: Date.now(),
          tubeId: props.tube.id,
          tubeName: props.tube.name,
          overall: m.overall,
          items: m.items,
          sectionPct: { ...sectionPct.current },
          curves: toCurveData(store.current),
          xLabel: xLabel.current,
        });
        break;
      }
    }
  }

  const curves = toCurveData(store.current);

  return (
    <div class="runpanel">
      <div class="runhead">
        <h2>{props.tube.name}</h2>
        <span class="badge">{props.tube.base}</span>
        <span class="badge">{props.tube.type}</span>
        {!props.tube.verified && <span class="badge unv">unverified</span>}
        <a class="dslink" href={datasheetUrl(props.tube).url} target="_blank" rel="noopener noreferrer">
          {datasheetUrl(props.tube).direct ? "datasheet ↗" : "find datasheet ↗"}
        </a>
        <span class="spacer" />
        <span class="status">{status}</span>
        <button disabled={running} onClick={() => start(false)}>
          {running ? "Running..." : "Run test"}
        </button>
      </div>

      {confirmMsg && (
        <div class="confirmbox">
          <p>⚠ {confirmMsg}</p>
          <button onClick={() => start(true)}>I checked the pinout - run anyway</button>
        </div>
      )}
      {error && <div class="errorbox">Error: {error}</div>}

      {steps.length > 0 && (
        <ol class="steps">
          {steps.map((s) => (
            <li key={s.index} class={s.done ? "done" : "active"}>
              {s.done ? "✓" : "▸"} {s.step}
            </li>
          ))}
        </ol>
      )}

      {verdict && (
        <div class={`verdict v-${verdict.overall.toLowerCase()}`}>
          <div class="overall">{verdict.overall}</div>
          <ul>
            {verdict.items.map((it) => (
              <li key={it.label} class={it.pass ? "pass" : "fail"}>
                {it.pass ? "PASS" : "FAIL"} · {it.label}: {it.value}
              </li>
            ))}
          </ul>
        </div>
      )}

      {curves.series.length > 0 && (
        <>
          <CurveChart data={curves} xLabel={xLabel.current} />
          <button class="ghost" onClick={() => exportCsv(props.tube.id, curves)}>Export CSV</button>
        </>
      )}
      <span style="display:none">{tick}</span>
    </div>
  );
}

function toCurveData(store: Map<string, Map<number, number>>): CurveData {
  const xs = new Set<number>();
  for (const m of store.values()) for (const x of m.keys()) xs.add(x);
  const x = [...xs].sort((a, b) => a - b);
  const series = [...store.entries()].map(([label, m]) => ({
    label,
    values: x.map((xi) => m.get(xi) ?? null),
  }));
  return { x, series };
}

function exportCsv(tubeId: string, data: CurveData) {
  const head = ["x", ...data.series.map((s) => s.label)].join(",");
  const rows = data.x.map((xi, i) => [xi, ...data.series.map((s) => s.values[i] ?? "")].join(","));
  const blob = new Blob([[head, ...rows].join("\n")], { type: "text/csv" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${tubeId}-curves.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}
