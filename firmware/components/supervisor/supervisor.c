#include "supervisor.h"

tl_state_t tl_supervisor_next(tl_state_t s, tl_event_t e)
{
    if (e == TL_EV_FAULT) return TL_ST_FAULT; // from anywhere

    switch (s) {
    case TL_ST_BOOT:      if (e == TL_EV_INIT_OK) return TL_ST_IDLE; break;
    case TL_ST_IDLE:      if (e == TL_EV_START) return TL_ST_PIN_CHECK; break;
    case TL_ST_PIN_CHECK: if (e == TL_EV_PINS_OK) return TL_ST_HEATING; break;
    case TL_ST_HEATING:   if (e == TL_EV_HEATER_STABLE) return TL_ST_READY; break;
    case TL_ST_READY:
        if (e == TL_EV_ARM_PULSE) return TL_ST_PULSE;
        if (e == TL_EV_RUN_COMPLETE) return TL_ST_DISCHARGE;
        break;
    case TL_ST_PULSE:     if (e == TL_EV_PULSE_DONE) return TL_ST_READY; break;
    case TL_ST_DISCHARGE: if (e == TL_EV_DISCHARGED) return TL_ST_IDLE; break;
    case TL_ST_FAULT:     if (e == TL_EV_FAULT_CLEARED) return TL_ST_IDLE; break;
    }
    return s; // illegal transition: hold state
}

bool tl_hv_permitted(tl_state_t s)
{
    return s == TL_ST_READY || s == TL_ST_PULSE;
}

bool tl_relay_change_permitted(tl_state_t s)
{
    return s == TL_ST_IDLE || s == TL_ST_PIN_CHECK;
}

const char *tl_state_name(tl_state_t s)
{
    static const char *names[] = {"BOOT", "IDLE", "PIN_CHECK", "HEATING",
                                  "READY", "PULSE", "DISCHARGE", "FAULT"};
    return (s >= 0 && s <= TL_ST_FAULT) ? names[s] : "?";
}
