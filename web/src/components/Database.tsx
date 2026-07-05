import { useMemo, useState } from "preact/hooks";
import { datasheetUrl, type TubeSummary } from "../api";

export function Database(props: { tubes: TubeSummary[] }) {
  const [q, setQ] = useState("");

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const all = [...props.tubes].sort((a, b) => a.name.localeCompare(b.name));
    if (!needle) return all;
    return all.filter(
      (t) =>
        t.id.includes(needle) ||
        t.name.toLowerCase().includes(needle) ||
        t.base.includes(needle) ||
        t.type.includes(needle) ||
        t.aliases.some((a) => a.toLowerCase().includes(needle)),
    );
  }, [q, props.tubes]);

  return (
    <div class="database">
      <div class="dbhead">
        <input
          type="search"
          placeholder="Filter by name, alias, base, type…"
          value={q}
          onInput={(e) => setQ((e.target as HTMLInputElement).value)}
        />
        <span class="hint">
          {props.tubes.length} definitions · missing one? It's a single JSON file — see CONTRIBUTING.md
        </span>
      </div>
      <table>
        <thead>
          <tr>
            <th>Tube</th><th>Aliases</th><th>Base</th><th>Type</th><th>Heater</th><th>Status</th><th>Spec (PDF)</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((t) => {
            const ds = datasheetUrl(t);
            return (
              <tr key={t.id}>
                <td class="tname">{t.name}</td>
                <td class="dim">{t.aliases.join(", ")}</td>
                <td>{t.base}</td>
                <td>{t.type}</td>
                <td>{fmtHeater(t)}</td>
                <td>
                  {t.draft ? (
                    <span class="badge draft">draft</span>
                  ) : t.verified ? (
                    <span class="badge ok">verified</span>
                  ) : (
                    <span class="badge unv">unverified</span>
                  )}
                </td>
                <td>
                  <a href={ds.url} target="_blank" rel="noopener noreferrer">
                    {ds.direct ? "PDF ↗" : "find ↗"}
                  </a>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p class="hint">
        "PDF ↗" opens the datasheet linked in the tube's definition (<code>meta.datasheet</code>); "find ↗" is a
        search fallback — adding the real PDF URL to the JSON is a great first contribution. Datasheets are linked,
        never bundled, to keep the repository free of third-party scans.
      </p>
    </div>
  );
}

function fmtHeater(t: TubeSummary): string {
  if (!t.heater) return "—";
  const v = t.heater.v.join(" / ");
  return `${v} V · ${t.heater.i_a} A${t.heater.dh ? " · DH" : ""}`;
}
