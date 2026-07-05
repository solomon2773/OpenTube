import { useEffect, useState } from "preact/hooks";
import { getDevice, getTubes, type TubeSummary } from "./api";
import { TubeList } from "./components/TubeList";
import { RunPanel, type CompletedRun } from "./components/RunPanel";
import { Matching } from "./components/Matching";

type Tab = "test" | "matching";

export function App() {
  const [tubes, setTubes] = useState<TubeSummary[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("test");
  const [device, setDevice] = useState<string>("connecting...");
  const [runs, setRuns] = useState<CompletedRun[]>([]);

  useEffect(() => {
    getTubes().then(setTubes).catch(() => setDevice("no device"));
    getDevice()
      .then((d) => setDevice(`${d.device} · fw ${d.fw}`))
      .catch(() => setDevice("no device"));
  }, []);

  const tube = tubes.find((t) => t.id === selected) ?? null;

  return (
    <div class="layout">
      <header>
        <h1>OpenTube</h1>
        <nav>
          <button class={tab === "test" ? "on" : ""} onClick={() => setTab("test")}>Test</button>
          <button class={tab === "matching" ? "on" : ""} onClick={() => setTab("matching")}>
            Matching{runs.length ? ` (${runs.length})` : ""}
          </button>
        </nav>
        <span class="device">{device}</span>
      </header>

      {tab === "test" && (
        <main class="cols">
          <TubeList tubes={tubes} selected={selected} onSelect={setSelected} />
          {tube ? (
            <RunPanel tube={tube} onComplete={(r) => setRuns((rs) => [...rs, r])} />
          ) : (
            <div class="placeholder">
              <p>Select a tube to test.</p>
              <p class="hint">
                Missing a tube? Definitions are plain JSON - see <code>CONTRIBUTING.md</code>. Drafts show in
                the list so gaps are visible.
              </p>
            </div>
          )}
        </main>
      )}

      {tab === "matching" && (
        <main>
          <Matching runs={runs} />
        </main>
      )}

      <footer>
        <span>⚠ High-voltage instrument - read SAFETY.md before building or using hardware.</span>
      </footer>
    </div>
  );
}
