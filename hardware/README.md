# OpenTube hardware — electrical specification

**Status: specification complete, no schematic/PCB yet.** This document is the input to Phase 1 (breadboard validation of the pulse core) and Phase 2 (KiCad capture + layout). It is licensed CERN-OHL-P-2.0. Read [SAFETY.md](../SAFETY.md) first; its design rules are requirements, not suggestions.

## 1. Power architecture

One external certified 24 V / 150 W brick. No mains inside the enclosure.

| Rail | Range | Current | Topology | Notes |
|---|---|---|---|---|
| Anode bank | 0–400 V | 1 A pulsed | Boost → 470 µF/450 V bank | Hysteretic MCU-supervised charge; charge only to test voltage |
| Screen bank | 0–400 V | 300 mA pulsed | Boost → 220 µF/450 V bank | Independent of anode |
| Grid bias | +10 … −150 V | ±2 mA hard limit | Inverting supply + HV op-amp DAC buffer | The only continuously-live rail; current limit is a safety feature |
| Heater | 1.2–13 V | 0.02–7 A | Sync buck + low-range post-stage | Programmable current limit, soft-start, remote sense at socket; low range covers 1.4 V battery filaments and the 2.5 V/2.5 A 2A3 |
| Logic | 3.3 V / 5 V | — | Bucks | ESP32-S3, ADC/DAC, relay drivers |

Pulse discipline: banks charge between points; a 1 ms MOSFET-gated pulse connects the bank to the tube while the ADC burst-samples voltage and current mid-pulse. Bank droop during the pulse is measured, not fought. Duty cycle keeps average dissipation trivial.

## 2. Switching matrix

**6 rails × 10 columns = 60 crosspoints.** Rails: anode, screen, grid, cathode, H+, H−. Columns: socket pins 1–9 (all six sockets paralleled pin-for-pin) + column 10 = top-cap flying lead. Plus one **isolation relay per HV rail** (enables the link-bus trick below and guarantees a de-energized rail during grid-only steps).

- Relays: 60 × SPST, chosen for ≥ 400 V DC *standoff* (they never switch under load — **cold switching only**, enforced by the tested supervisor state machine). Signal relays with 1 kV dielectric withstand are acceptable and cheap; contact current rating ≥ 2 A for heater columns.
- Drivers: 74HC595 shift-register chain + ULN2803/TBD62783 sink drivers; a readback latch verifies the written pattern before any HV enable.
- **Link bus:** with a rail's isolation relay open, that idle rail may jumper two pins (e.g. 6C33C series-heater pins 2–6). Firmware feature flag; v1 ships parallel-heater support only.
- **Expansion header:** keyed 10-way connector exposing all columns for community socket-adapter boards (loctal, rimlock, UX5/UX6, nuvistor). Compactron needs 13 columns → hardware v2.

## 3. Sensing

All primary current measurements are **per-bank return-leg shunts**: each bank's negative terminal returns to ground *only* through its shunt, so during a pulse the shunt sees exactly that source's electrode current. Ground-referenced, source-attributed, and — critically — correct for **directly heated tubes**, where filament current would swamp any cathode-leg measurement. The cathode-return shunt exists as a plausibility cross-check and is ignored when `heater.dh` is set.

| Channel | Path | Range |
|---|---|---|
| Va, Vg2 | 1000:1 precision dividers at bank outputs | 0–400 V |
| Ia | Anode-bank return shunt (e.g. 0.5 Ω) + zero-drift diff amp | 0–1 A |
| Ig2 | Screen-bank return shunt | 0–300 mA |
| Ik | Cathode-return shunt (cross-check; disabled for DH) | 0–1.2 A |
| Ig | Grid driver output, high-value shunt + chopper amp | ±100 µA (leakage/gas) |
| Heater V/I | Remote sense at socket + low-side shunt | 0–13 V / 0–7 A |

ADC: **ADS8688** (8-ch, 16-bit, 500 kSPS, ±10.24 V bipolar inputs — tolerant front end). DAC: **DAC8564** quad 16-bit for anode/screen/grid/heater setpoints. MCU: **ESP32-S3-WROOM-1-N16R8**.

## 4. Safety circuits (hardware, MCU-independent)

- Latched overcurrent comparator on the anode shunt → kills the pulse gate directly and flags the MCU. Firmware cannot mask it.
- HV-present LED driven by a comparator on max(Va, Vg2) > 40 V.
- Physical **arm/start button** in series with the pulse-gate enable.
- Active discharge FETs + always-connected bleeders; discharge verified < 40 V by ADC before IDLE.
- Fuse on the 24 V input; TVS on every external-facing net; recessed socket types.

## 5. Test capabilities (all recipe-driven from the tube DB)

Shorts (cold, matrix-scanned) · heater soak with current window · H–K leakage · grid leakage/gas · static point with Ia/gm verdict vs datasheet nominal · two-point gm · plate curve families · emission sag (heater −10 %) · section balance · pair matching (web app).

## 6. Envelope

400 V / 1 A pulsed anode · 400 V / 300 mA pulsed screen · +10…−150 V grid @ 2 mA · 1.2–13 V / 7 A heater · 1 ms pulses. Out of scope v1: PL-series 25/40 V heaters, Compactron bases, >1 A anode current, continuous-DC operation.

## 7. Layout rules for Phase 2

- Creepage ≥ 3.2 mm for 400 V nets (pollution degree 2); slot under the pulse FET and bank terminals.
- Kelvin connections on every shunt; star ground at the ADC.
- HV section on its own board region with a guard moat; no HV under the ESP32 antenna keep-out.
- The relay matrix wants a dedicated board or region with a repeated 6-relay column cell — layout once, array ×10.

## 8. Estimated BOM

≈ $260–370: banks + boosts ~$60, matrix (60 relays + drivers) ~$75, ADC/DAC/analog ~$55, ESP32-S3 module ~$8, heater stage ~$30, sockets + top cap + header ~$35, enclosure/misc ~$60.

## Prior art

Pulsed tube measurement is proven by the uTracer (Ronald Dekker) and eTracer projects; this spec differs in the six-socket relay matrix, per-bank return-leg sensing for DH support, the isolated-rail link bus, and the WiFi/web-native, data-driven control model.
