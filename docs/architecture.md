# Architecture

## The one commitment: tubes are data

Firmware ships *primitives* — route pins, set bias, charge, pulse, sample, discharge. Everything tube-specific lives in `tubes/*.json`, validated against `schema/tube.schema.json` (v2) twice: in CI on every PR, and on-device when a definition loads. The recipe step vocabulary (`shorts`, `heaterSoak`, `hkLeakage`, `gridLeakage`, `staticPoint`, `gmDelta`, `sweep`, `emissionSag`, `balance`) is versioned and closed — unknown steps are rejected at validation, so a definition written for a future firmware fails loudly on an old one. New tubes are never firmware changes; new *step types* are.

Pipeline: tube JSON → schema validation → pin router (with `schema/bases.json`, the socket registry) → recipe interpreter → measurement engine → verdict/curves.

## Measurement model

Pulsed, uTracer-style: charge capacitor banks to the test voltage, fire a 1 ms MOSFET-gated pulse, burst-sample V and I mid-pulse with a 16-bit ADC, discharge between recipe steps. No continuous HV (safety), no device heating during sweeps (accuracy), modest supplies reaching 400 V / 1 A peaks (cost).

## Routing model

6 rails (anode, screen, grid, cathode, H+, H−) × 10 columns (pins 1–9 paralleled across all six sockets, column 10 = top cap) = 60 cold-switched relays, plus one isolation relay per HV rail. Any tube reduces to "which rail touches which pin" — triodes, pentodes (g3 defaults to the cathode rail, overridable), rectifiers (no grid), heptodes (grids strapped to available rails), directly heated tubes (no cathode pin; the engine references the filament).

An **idle, isolated rail can serve as a jumper bus** between two pins — how 12.6 V series heater strings (6C33C pins 2–6) will be supported. Firmware flag; v1 = parallel heaters only.

## Sensing model (why DH tubes just work)

Each HV bank's negative terminal returns to ground only through its own shunt, so Ia and Ig2 are measured *at their source* — ground-referenced amps, correct attribution, and immune to whatever the cathode circuit is. For directly heated tubes the filament is the cathode and carries amps of heater current; a cathode-leg measurement would be swamped, so the cathode shunt is a plausibility cross-check only, disabled when `heater.dh` is set.

## Firmware split

Portable, host-tested C core (`interpreter`, `engine`, `supervisor` — CI runs them under `-Wall -Wextra -Werror`) + a thin ESP-IDF shell (untested skeleton until Phase 3). Supervisor invariants, enforced and tested: **HV charging only in READY/PULSE; relay changes only in IDLE/PIN_CHECK; FAULT dominates from anywhere and requires explicit clearing.** Planned task split: core 0 WiFi + HTTP/WS server, core 1 measurement loop.

## Envelope

| | |
|---|---|
| Anode / Screen | 0–400 V, 1 A / 300 mA (1 ms pulses) |
| Grid | +10 … −150 V, 2 mA hard limit (continuous) |
| Heater | 1.2–13 V, 0.02–7 A, remote-sensed |
| Sockets | B7G, noval, octal, UX4, Magnoval, large 7-pin (6C33C), top cap, 10-way adapter header |

Covers everything from 1.4 V battery pentodes through 300B/2A3 DHTs to the 6C33C (6.3 V / 6.6 A parallel heaters, −150 V grid rating = exactly the grid envelope). Explicitly out: PL-series 25/40 V heaters, Compactron (needs 13 matrix columns — v2).
