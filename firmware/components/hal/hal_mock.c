// Host-test HAL: a synthetic tube stands in for the analog front end.
// Same simplified emission laws as mock/model.mjs so host tests and the
// web mock agree on behavior. Not compiled into the ESP-IDF build.
#include "hal_mock.h"
#include <math.h>

static float limf(float x) { return x > 0.0f ? x : 0.0f; }

static float model_ia(const tl_hal_mock_t *m, float va, float vg, float vg2)
{
    switch (m->kind) {
    case TL_MOCK_DIODE:
        return m->P * powf(limf(va), 1.5f);
    case TL_MOCK_TRIODE:
        return m->P * powf(limf(va + m->mu * vg), 1.5f);
    case TL_MOCK_PENTODE:
    default: {
        float ik = m->P * powf(limf(vg2 + m->mug2 * vg), 1.5f);
        return ik * tanhf(limf(va) / m->knee);
    }
    }
}

static int mock_set_grid(void *ctx, float vg)
{
    ((tl_hal_mock_t *)ctx)->vg = vg;
    return 0;
}
static int mock_charge(void *ctx, float va, float vg2)
{
    tl_hal_mock_t *m = ctx;
    m->va_t = va;
    m->vg2_t = vg2;
    return 0;
}
static int mock_pulse(void *ctx, float *va_actual, float *ia_ma, float *ig2_ma)
{
    tl_hal_mock_t *m = ctx;
    m->pulses++;
    *va_actual = m->va_t;
    *ia_ma = model_ia(m, m->va_t, m->vg, m->vg2_t);
    if (ig2_ma) {
        if (m->kind == TL_MOCK_PENTODE) {
            float ik = m->P * powf(limf(m->vg2_t + m->mug2 * m->vg), 1.5f);
            *ig2_ma = (ik - *ia_ma) * 0.9f;
        } else {
            *ig2_ma = 0.0f;
        }
    }
    return 0;
}
static int mock_discharge(void *ctx)
{
    ((tl_hal_mock_t *)ctx)->discharges++;
    return 0;
}

void tl_hal_mock_init(tl_hal_t *hal, tl_hal_mock_t *ctx)
{
    hal->ctx = ctx;
    hal->set_grid = mock_set_grid;
    hal->charge = mock_charge;
    hal->pulse_measure = mock_pulse;
    hal->discharge = mock_discharge;
}

void tl_hal_mock_calibrate_triode(tl_hal_mock_t *m, float mu, float va, float vg, float ia_ma)
{
    m->kind = TL_MOCK_TRIODE;
    m->mu = mu;
    m->P = ia_ma / powf(limf(va + mu * vg), 1.5f);
}
