export interface TubeSummary {
  id: string;
  name: string;
  aliases: string[];
  base: string;
  type: string;
  draft: boolean;
  verified: boolean;
  datasheet: string | null;
  heater: { v: string[]; i_a: number; dh: boolean } | null;
}

// Fallback when a definition has no meta.datasheet yet: a search link.
// Adding real PDF URLs to tube JSONs is a welcome micro-contribution.
export function datasheetUrl(t: TubeSummary): { url: string; direct: boolean } {
  if (t.datasheet) return { url: t.datasheet, direct: true };
  const q = encodeURIComponent(`${t.name} tube datasheet pdf`);
  return { url: `https://duckduckgo.com/?q=${q}`, direct: false };
}

export interface VerdictItem {
  label: string;
  value: string;
  pass: boolean;
}

export type WsMsg =
  | { type: "hello"; device: string; fw: string }
  | { type: "status"; state: string }
  | { type: "step"; index: number; step: string }
  | { type: "point"; stepIndex: number; section: string; series: string; x: number; ia_ma: number; ig2_ma?: number }
  | { type: "result"; stepIndex: number; section?: string; data: Record<string, unknown> }
  | { type: "confirm"; reason: string; message: string }
  | { type: "verdict"; overall: "GOOD" | "WEAK" | "BAD"; quality_sim?: number; items: VerdictItem[] }
  | { type: "error"; error: string };

export async function getTubes(): Promise<TubeSummary[]> {
  const r = await fetch("/api/tubes");
  if (!r.ok) throw new Error(`GET /api/tubes ${r.status}`);
  return r.json();
}

export async function getDevice(): Promise<{ device: string; fw: string; state: string }> {
  const r = await fetch("/api/device");
  if (!r.ok) throw new Error(`GET /api/device ${r.status}`);
  return r.json();
}

export function openWs(onMsg: (m: WsMsg) => void, onOpen?: () => void): WebSocket {
  const proto = location.protocol === "https:" ? "wss" : "ws";
  const ws = new WebSocket(`${proto}://${location.host}/ws`);
  ws.onmessage = (ev) => {
    try {
      onMsg(JSON.parse(ev.data) as WsMsg);
    } catch {
      /* ignore malformed frames */
    }
  };
  if (onOpen) ws.onopen = onOpen;
  return ws;
}
