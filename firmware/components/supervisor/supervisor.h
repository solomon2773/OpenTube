// Safety supervisor state machine. Pure logic, host-testable.
// Invariants enforced by callers via the two permission predicates:
//   - HV charging only in READY / PULSE
//   - Relay (matrix) changes only in IDLE / PIN_CHECK (cold switching)
#pragma once
#include <stdbool.h>

typedef enum {
    TL_ST_BOOT,
    TL_ST_IDLE,
    TL_ST_PIN_CHECK,
    TL_ST_HEATING,
    TL_ST_READY,
    TL_ST_PULSE,
    TL_ST_DISCHARGE,
    TL_ST_FAULT,
} tl_state_t;

typedef enum {
    TL_EV_INIT_OK,
    TL_EV_START,          // user starts a run
    TL_EV_PINS_OK,        // shorts / routing check passed
    TL_EV_HEATER_STABLE,  // soak complete, current in window
    TL_EV_ARM_PULSE,      // engine requests a pulse
    TL_EV_PULSE_DONE,     // pulse fired + sampled; banks recharge in READY
    TL_EV_RUN_COMPLETE,   // recipe finished
    TL_EV_DISCHARGED,     // banks verified < 40 V
    TL_EV_FAULT,          // HW comparator, watchdog, or any invariant breach
    TL_EV_FAULT_CLEARED,
} tl_event_t;

// Returns the next state; returns the same state if the transition is illegal
// (caller logs and, for safety-relevant paths, escalates to TL_EV_FAULT).
tl_state_t tl_supervisor_next(tl_state_t s, tl_event_t e);

bool tl_hv_permitted(tl_state_t s);
bool tl_relay_change_permitted(tl_state_t s);
const char *tl_state_name(tl_state_t s);
