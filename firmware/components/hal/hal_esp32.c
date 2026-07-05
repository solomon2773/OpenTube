// =============================================================================
// OpenTube HAL for ESP32-S3 - UNTESTED SKELETON
// =============================================================================
// This file has never run on hardware. It exists so the architecture is
// explicit: which peripheral does what, and where Phase 1/3 bring-up work
// lands. Every function is a stub that returns -1 (fault) until implemented,
// so accidentally flashing this cannot energize anything.
//
// Planned peripheral map (see hardware/README.md for the electrical spec):
//   SPI2  -> ADS8688 8-ch 16-bit ADC        (Va, Vg2, Ia shunt, Ig2 shunt,
//                                            Ik cross-check, heater V/I, grid I)
//   SPI3  -> quad 16-bit DAC (DAC8564)      (anode target, screen target,
//                                            grid bias, heater setpoint)
//   GPIO  -> 74HC595 chain + drivers        (60-relay matrix, rail isolation)
//   MCPWM -> pulse FET gate (1 ms, one-shot, hardware-timed)
//   GPIO  -> HW fault comparator input      (latched overcurrent, NMI-class)
//   LEDC  -> heater pre-regulator PWM       (hysteretic charge control)
// =============================================================================
#include "hal.h"

// TODO(phase3): replace with real pin assignments from the Phase 2 schematic.
#define TL_PIN_PULSE_GATE   (-1)
#define TL_PIN_FAULT_IN     (-1)
#define TL_PIN_HV_LED       (-1)
#define TL_PIN_ARM_BUTTON   (-1)

static int esp32_set_grid(void *ctx, float vg)
{
    (void)ctx; (void)vg;
    // TODO(phase3): write grid DAC channel; verify readback within 100 mV.
    return -1;
}

static int esp32_charge(void *ctx, float va, float vg2)
{
    (void)ctx; (void)va; (void)vg2;
    // TODO(phase3): hysteretic boost charging to targets; enforce
    // tl_hv_permitted() and the arm button before enabling converters.
    return -1;
}

static int esp32_pulse_measure(void *ctx, float *va_actual, float *ia_ma, float *ig2_ma)
{
    (void)ctx; (void)va_actual; (void)ia_ma; (void)ig2_ma;
    // TODO(phase3): MCPWM one-shot gate; ADS8688 burst-sample mid-pulse;
    // abort immediately if the fault comparator latches.
    return -1;
}

static int esp32_discharge(void *ctx)
{
    (void)ctx;
    // TODO(phase3): active discharge FETs; block until all banks < 40 V,
    // verified by ADC readback; fault if not reached within 2 s.
    return -1;
}

void tl_hal_esp32_init(tl_hal_t *hal)
{
    hal->ctx = 0;
    hal->set_grid = esp32_set_grid;
    hal->charge = esp32_charge;
    hal->pulse_measure = esp32_pulse_measure;
    hal->discharge = esp32_discharge;
}
