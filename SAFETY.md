# Safety

**This project can kill you.** Read all of this before building or energizing anything.

## The hazards

- **Up to 400 V DC** on the anode and screen capacitor banks. The banks store real energy (tens of joules). DC at these voltages causes sustained muscle contraction — you may not be able to let go.
- **Charge persists after power-off.** Capacitors hold their charge until discharged. The design includes active discharge and bleeder resistors, but *verify with a meter* before touching anything. Treat every capacitor as charged until proven otherwise.
- **All sockets are wired in parallel.** During a test, the pins of every *empty* socket carry the same voltages as the tube under test. The grid rail carries up to −150 V DC continuously (current-limited); anode/screen pulses reach 400 V. Keep hands away from all sockets whenever the HV LED is lit.
- **Tubes get hot.** Power tubes like the 6C33C dissipate tens of watts through their envelope during heating alone.

## Non-negotiable design rules (if you modify the design, keep these)

1. **Hardware overcurrent comparator independent of the MCU.** Firmware must never be the only thing between a fault and a fire.
2. **HV-present LED driven by a comparator from the actual rail voltage**, not by firmware belief.
3. **Physical arm/start button.** No pulse fires from the web UI alone.
4. **Cold switching only.** Relays change state only with all banks discharged and converters off; the supervisor state machine enforces this and it is tested in CI.
5. **Active discharge to < 40 V verified by ADC readback** before the instrument reports idle. Bleeders as backup.
6. **Grid stage hard current limit (~2 mA)** so the one continuously-live rail is a bite, not a hazard.
7. **Mains isolation by an external, certified 24 V supply.** No mains wiring inside the instrument, ever. The instrument connects to your network over WiFi precisely so there is no galvanic path to your laptop.

## Rules of use

- Never defeat, bridge, or "temporarily" bypass an interlock, the arm button, or a current limit.
- Never probe a live circuit by hand. Use clip-on probes, apply power, read, power down, verify discharge, then move probes.
- One hand in a pocket when working near HV. No rings, no watches.
- Don't work on this tired, rushed, or alone. Someone should know you're working on HV.
- If a test aborts on a fault, find out why before running again.

## Legal

This is an open-source design shared in the hope it is useful, **without warranty of any kind**, express or implied. It is not a product, has no safety certification, and the authors and contributors accept no liability for injury, death, or damage arising from its construction or use. See [LICENSE](LICENSE) and [hardware/LICENSE](hardware/LICENSE).
