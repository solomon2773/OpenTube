// OpenTube recipe interpreter - portable C, no ESP-IDF dependencies.
// Recipes arrive as parsed structs (a thin cJSON layer on-device fills them
// from tube JSON; host tests fill them directly). This layer owns iteration
// order and verdict math so behavior is identical on host and target.
#pragma once
#include <stdbool.h>

typedef enum {
    TL_STEP_SHORTS,
    TL_STEP_HEATER_SOAK,
    TL_STEP_HK_LEAKAGE,
    TL_STEP_GRID_LEAKAGE,
    TL_STEP_STATIC_POINT,
    TL_STEP_GM_DELTA,
    TL_STEP_SWEEP,
    TL_STEP_EMISSION_SAG,
    TL_STEP_BALANCE,
} tl_step_kind_t;

typedef struct { float start, stop, step; } tl_range_t;
typedef enum { TL_AXIS_NONE, TL_AXIS_VA, TL_AXIS_VG, TL_AXIS_VG2 } tl_axis_kind_t;
typedef struct { tl_axis_kind_t kind; tl_range_t r; } tl_axis_t;

typedef struct {
    tl_step_kind_t kind;
    union {
        struct { float v, max_ua; } hk;
        struct { float max_ua; } grid_leak;
        struct {
            float va, vg, vg2;
            bool has_vg, has_vg2;
            float nom_ia_ma, nom_gm_ma_v; // nom_gm_ma_v <= 0 -> not specified
            float good_pct, i_max_ma;     // i_max_ma <= 0 -> envelope default
        } sp;
        struct { float va, vg, vg2, delta_vg; bool has_vg2; } gmd;
        struct {
            tl_axis_t x, series;
            float fixed_va, fixed_vg, fixed_vg2;
            bool has_fixed_va, has_fixed_vg, has_fixed_vg2;
            float i_max_ma;
        } sweep;
        struct { float drop_pct, max_ia_drop_pct; } sag;
        struct { float max_dev_pct; } balance;
    } u;
} tl_step_t;

// ---- sweep iteration -------------------------------------------------------
typedef struct {
    const tl_step_t *st;
    int xi, si, nx, ns;
} tl_sweep_iter_t;

int  tl_range_count(tl_range_t r);           // number of points, 0 if invalid
void tl_sweep_begin(tl_sweep_iter_t *it, const tl_step_t *sweep);
// Returns false when exhausted. new_series is true on the first point of each
// series trace (UI uses it to start a new curve).
bool tl_sweep_next(tl_sweep_iter_t *it, float *x, float *series, bool *new_series);

// ---- verdict math ----------------------------------------------------------
typedef enum { TL_VERDICT_GOOD, TL_VERDICT_WEAK, TL_VERDICT_BAD } tl_verdict_t;

// GOOD: measured >= good_pct% of nominal.
// WEAK: within 20 points below good_pct.
// BAD:  below that.
tl_verdict_t tl_classify(float measured, float nominal, float good_pct);
float tl_pct(float measured, float nominal);
float tl_gm_two_point(float ia1_ma, float ia2_ma, float delta_vg);
