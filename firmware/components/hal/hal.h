// Hardware abstraction consumed by the measurement engine.
// hal_esp32.c implements it on real hardware (UNTESTED SKELETON until
// Phase 1 bring-up); hal_mock.c implements it with a synthetic tube model
// so the engine can be unit-tested on the host.
#pragma once

typedef struct tl_hal tl_hal_t;

struct tl_hal {
    void *ctx;
    // DC grid bias (cold-safe: current-limited to ~2 mA in hardware).
    int (*set_grid)(void *ctx, float vg);
    // Charge anode / screen banks to targets. Blocking, HV present after.
    int (*charge)(void *ctx, float va, float vg2);
    // Fire one ~1 ms pulse; sample mid-pulse. Returns measured values.
    int (*pulse_measure)(void *ctx, float *va_actual, float *ia_ma, float *ig2_ma);
    // Active discharge of all banks to < 40 V. Must always succeed or fault.
    int (*discharge)(void *ctx);
};
