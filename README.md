# OpenTube

**An open-source, WiFi-native vacuum tube tester.** Pulsed measurement (uTracer-style), a data-driven tube database where adding a tube is one JSON file, and a web UI served straight from the instrument.

> ## ⚠️ Safety — read first
> This project involves **lethal voltages** (up to 400 V DC on capacitor banks). It is a design-in-progress by hobbyists, **not a certified product**. Do not build or energize anything from this repository until you have read [SAFETY.md](SAFETY.md) and understand every warning in it. You build and operate at your own risk.


## What it does

Select a tube in the web app, plug it into the matching socket, press the physical arm button, and get: shorts/leakage screening, emission and gm against datasheet nominals with a GOOD/WEAK/BAD verdict, full plate-curve families, and section matching for pairs — for everything from a 1.4 V battery pentode to a 6C33C.

## Status — what's real today

| Component | State |
|---|---|
| Tube schema v2 + base registry | ✅ Done (`schema/`) |
| Tube database | ✅ 29 tubes + 5 drafts, all CI-validated, datasheet-linked (`tubes/`) |
| Validator | ✅ Working (`node tools/validate.mjs`) |
| Mock device (REST + WS protocol) | ✅ Working, end-to-end tested (`mock/`) |
| Web app (Preact + uPlot) | ✅ Builds, typechecks, runs against mock (`web/`) |
| Firmware core (interpreter/engine/supervisor) | ✅ Host-tested, `-Wall -Wextra -Werror` (`firmware/`) |
| ESP-IDF integration | 🚧 Untested skeleton — Phase 3 |
| Electronics | 📄 Full electrical spec written, no PCB yet — [hardware/README.md](hardware/README.md) |

## Quickstart (no hardware needed)

```bash
# terminal 1 - the mock device
cd mock && npm install && node server.mjs

# terminal 2 - the web app
cd web && npm install && npm run dev
# open http://localhost:5173 — pick a tube and Run test, or browse the Database tab (specs + datasheet PDFs)
```

The mock speaks the exact protocol the firmware will (see [docs/api.md](docs/api.md)) and synthesizes plausible curves from each tube's own nominal operating point — so UI work, tube definitions, and protocol changes all happen without touching high voltage.

## Architecture in one paragraph

A 24 V brick feeds boost converters that charge capacitor banks; measurements are 1 ms pulses fired into the tube while a 16-bit ADC samples voltage and current mid-pulse — no continuous HV, no heat, DC-accurate points. A 6-rail × 10-column relay matrix (cold-switched only) routes anode/screen/grid/cathode/heater to any pin of six paralleled sockets (B7G, noval, octal, UX4, Magnoval, large 7-pin) plus a top-cap lead and an expansion header. Everything tube-specific — pinout, heater wiring, test recipes, limits — is data in `tubes/*.json`, validated against `schema/tube.schema.json` in CI and on-device. Details: [docs/architecture.md](docs/architecture.md).

## Contributing

The easiest first PR is a tube definition: copy an existing JSON, fill it from a datasheet, run `node tools/validate.mjs`, open a PR. No hardware, no C, no TypeScript required. Ladder and rules: [CONTRIBUTING.md](CONTRIBUTING.md).

## License

Firmware, web app, tooling, and tube database: [Apache-2.0](LICENSE). Hardware design files and documentation under `hardware/`: [CERN-OHL-P-2.0](hardware/LICENSE).

## Prior art

The pulsed-measurement approach is proven by Ronald Dekker's [uTracer](https://www.dos4ever.com/uTracer3/uTracer3_pag0.html) and the eTracer — OpenTube's contribution is the open data-driven tube database, the WiFi/web-native workflow, and a fully open hardware + firmware stack.
