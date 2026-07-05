# Calibration (plan)

Phase 3 work — recorded here so the data model is ready.

- **What gets calibrated:** the four DAC setpoint slopes/offsets (anode, screen, grid, heater), the divider ratios (Va, Vg2), and the shunt gains (Ia, Ig2, Ik, Ig, heater I).
- **How:** two-point cal against an external DMM at guided setpoints; grid channel additionally against a precision 1 MΩ load for the µA leakage range.
- **Storage:** JSON blob in NVS, exportable via `GET /api/cal` (planned), so a builder's calibration survives reflashes and can be shared/restored.
- **Trust chain:** every measurement response will carry `cal_id` + date once implemented, so curve files are traceable to a calibration state.
