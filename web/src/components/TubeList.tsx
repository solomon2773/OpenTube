import { useMemo, useState } from "preact/hooks";
import type { TubeSummary } from "../api";

export function TubeList(props: {
  tubes: TubeSummary[];
  selected: string | null;
  onSelect: (id: string) => void;
}) {
  const [q, setQ] = useState("");
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return props.tubes;
    return props.tubes.filter(
      (t) =>
        t.id.includes(needle) ||
        t.name.toLowerCase().includes(needle) ||
        t.aliases.some((a) => a.toLowerCase().includes(needle)),
    );
  }, [q, props.tubes]);

  return (
    <div class="tubelist">
      <input
        type="search"
        placeholder="Search (12AX7, ECC83...)"
        value={q}
        onInput={(e) => setQ((e.target as HTMLInputElement).value)}
      />
      <ul>
        {filtered.map((t) => (
          <li
            key={t.id}
            class={props.selected === t.id ? "sel" : ""}
            onClick={() => onPick(t, props.onSelect)}
          >
            <span class="tname">{t.name}</span>
            <span class="badges">
              <span class="badge">{t.base}</span>
              <span class="badge">{t.type}</span>
              {t.draft && <span class="badge draft">draft</span>}
              {!t.draft && !t.verified && <span class="badge unv">unverified</span>}
            </span>
          </li>
        ))}
        {filtered.length === 0 && <li class="empty">No matches - contribute one! See CONTRIBUTING.md</li>}
      </ul>
    </div>
  );
}

function onPick(t: TubeSummary, cb: (id: string) => void) {
  if (t.draft) return; // drafts are not runnable; still visible so the gap is discoverable
  cb(t.id);
}
