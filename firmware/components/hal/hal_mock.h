#pragma once
#include "hal.h"

typedef enum { TL_MOCK_TRIODE, TL_MOCK_PENTODE, TL_MOCK_DIODE } tl_mock_kind_t;

typedef struct {
    tl_mock_kind_t kind;
    float mu, mug2, knee;
    float P; // perveance, mA / V^1.5
    float vg, va_t, vg2_t;
    int pulses, discharges;
} tl_hal_mock_t;

void tl_hal_mock_init(tl_hal_t *hal, tl_hal_mock_t *ctx);
// Set perveance so the model reproduces ia_ma at (va, vg) for a triode of given mu.
void tl_hal_mock_calibrate_triode(tl_hal_mock_t *m, float mu, float va, float vg, float ia_ma);
