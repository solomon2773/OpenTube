# Contributing to OpenTube

Contributions land on a ladder — pick the rung that matches the tools you have. Every rung above the first is optional; the tube database alone is a complete, valuable contribution surface.

## Rung 1 — Add a tube definition (no hardware, no code)

A tube is one JSON file. To add one:

1. Find the datasheet (franks tube pages, tubebooks.org, manufacturer scans).
2. Copy the closest existing file in `tubes/` (e.g. `12ax7.json` for a dual triode, `el34.json` for a pentode, `300b.json` for a directly heated triode, `6x4.json` for a rectifier).
3. Fill in: pinout per section, heater wiring per voltage, a `staticPoint` at the datasheet's typical operating point, sensible leakage limits, and a `sweep` for curve families. Stay inside the hardware envelope (400 V / −150 V grid / 13 V heater — the schema enforces it).
4. Validate: `cd tools && npm install && node validate.mjs`
5. Open a PR with the datasheet link in `meta.source`.

**Rules of honesty:**
- New definitions start with `"verified": false`. The `verified` flag flips to `true` only in a review where a second person checks pinout and operating point against the linked datasheet. Devices warn before running unverified definitions — that warning is a feature, not friction.
- Don't know the pinout yet? Submit a **draft**: set `"draft": true` and omit `sections`/`recipes`/`heater`. Drafts pass CI, show up in the UI as gaps to fill, and make perfect follow-up PRs. See `tubes/drafts/el509.json`.
- Never guess a pinout. A wrong pin map on a power tube means a shorted supply or a destroyed tube — the confirm-gate exists because of exactly this.
- **Micro-contributions welcome:** adding a `meta.datasheet` URL (a direct PDF link, e.g. on frank.pocnet.net) to an existing definition is a one-line PR that improves the web app's Database view. Datasheets are linked, never committed to the repo.

## Rung 2 — Web app (mock device, no hardware)

```bash
cd mock && npm install && node server.mjs     # terminal 1
cd web  && npm install && npm run dev          # terminal 2
```

The mock speaks the full REST + WebSocket protocol (`docs/api.md`) and generates curves calibrated from each tube's own nominal point. UI, charting, matching workflow, CSV export — all hackable with zero volts involved. `npm run typecheck` and `npm run build` must stay green (CI checks both).

## Rung 3 — Firmware core (gcc is enough)

The interpreter, engine, and supervisor are portable C with no ESP-IDF dependency. `make -C firmware/host_tests` builds them with `-Wall -Wextra -Werror` and runs the suite. New engine behavior needs a host test in the same PR. The ESP-IDF shell is Phase 3 work — coordinate on an issue before touching it.

## Rung 4 — Hardware

`hardware/README.md` is the electrical spec. Schematic capture and layout (KiCad) happen in Phase 2; review of the spec — creepage, part selection, sensing topology — is welcome right now via issues. **Safety-relevant design rules in [SAFETY.md](SAFETY.md) are non-negotiable in any PR.**

## Ground rules

- Be kind; assume good faith.
- One logical change per PR; CI must pass.
- By contributing you agree your contribution is licensed under the repo licenses (Apache-2.0 for code/data, CERN-OHL-P-2.0 for hardware).
