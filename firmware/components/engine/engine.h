// Measurement engine: executes interpreter steps against a HAL.
// Portable C - identical logic on host (hal_mock) and target (hal_esp32).
#pragma once
#include "../interpreter/interpreter.h"
#include "../hal/hal.h"

#define TL_ENGINE_I_MAX_DEFAULT_MA 1000.0f

// 0 ok, -1 HAL error, -2 compliance trip (current exceeded i_max at the
// operating point; banks discharged before returning).
typedef struct {
    float ia_ma, gm_ma_v;
    float ia_pct;
    float gm_pct;      // < 0 when nominal gm unspecified
    tl_verdict_t verdict;
} tl_sp_result_t;

int tl_engine_static_point(const tl_hal_t *hal, const tl_step_t *st, tl_sp_result_t *out);

typedef void (*tl_point_cb)(void *user, bool new_series, float series, float x,
                            float ia_ma, float ig2_ma);

// Sweep: points above i_max_ma are reported clamped at the limit (the
// hardware comparator provides the hard abort; this is the soft ceiling).
int tl_engine_sweep(const tl_hal_t *hal, const tl_step_t *st, tl_point_cb cb, void *user);
