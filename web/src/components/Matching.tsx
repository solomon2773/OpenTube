import { useMemo, useState } from "preact/hooks";
import type { CompletedRun } from "./RunPanel";
import { CurveChart, type CurveData } from "./CurveChart";

export function Matching(props: { runs: CompletedRun[] }) {
  const [sel, setSel] = useState<Set<number>>(new Set());

  const toggle = (ts: number) =>
    setSel((s) => {
      const n = new Set(s);
      n.has(ts) ? n.delete(ts) : n.add(ts);
      return n;
    });

  const overlay: CurveData = useMemo(() => {
    const chosen = props.runs.filter((r) => sel.has(r.ts));
    const xs = new Set<number>();
    for (const r of chosen) for (const x of r.curves.x) xs.add(x);
    const x = [...xs].sort((a, b) => a - b);
    const series = chosen.flatMap((r, ri) =>
      r.curves.series.map((s) => ({
        label: `#${ri + 1} ${s.label}`,
        values: x.map((xi) => {
          const idx = r.curves.x.indexOf(xi);
          return idx >= 0 ? s.values[idx] : null;
        }),
      })),
    );
    return { x, series };
  }, [sel, props.runs]);

  if (props.runs.length === 0)
    return <p class="hint">Run a few tubes on the Test tab first - completed runs land here for side-by-side matching.</p>;

  return (
    <div class="matching">
      <table>
        <thead>
          <tr>
            <th></th><th>#</th><th>Tube</th><th>When</th><th>Verdict</th><th>Ia %</th><th>gm %</th>
          </tr>
        </thead>
        <tbody>
          {props.runs.map((r, i) => (
            <tr key={r.ts}>
              <td><input type="checkbox" checked={sel.has(r.ts)} onChange={() => toggle(r.ts)} /></td>
              <td>{i + 1}</td>
              <td>{r.tubeName}</td>
              <td>{new Date(r.ts).toLocaleTimeString()}</td>
              <td class={`v-${r.overall.toLowerCase()}`}>{r.overall}</td>
              <td>{fmtPct(r, "ia_pct")}</td>
              <td>{fmtPct(r, "gm_pct")}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {overlay.series.length > 0 && <CurveChart data={overlay} xLabel="Va (V)" height={360} />}
      {sel.size === 0 && <p class="hint">Select two or more runs to overlay their curve families.</p>}
    </div>
  );
}

function fmtPct(r: CompletedRun, key: "ia_pct" | "gm_pct"): string {
  const vals = Object.entries(r.sectionPct)
    .map(([name, p]) => (p[key] !== undefined ? `${name}:${p[key]}%` : null))
    .filter(Boolean);
  return vals.join(" ") || "-";
}
