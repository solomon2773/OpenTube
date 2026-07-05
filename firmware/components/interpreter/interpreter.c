#include "interpreter.h"
#include <math.h>

int tl_range_count(tl_range_t r)
{
    if (r.step == 0.0f) return 0;
    float span = r.stop - r.start;
    if (span != 0.0f && ((span > 0.0f) != (r.step > 0.0f))) return 0; // step moves away from stop
    return (int)floorf(fabsf(span / r.step) + 1e-6f) + 1;
}

void tl_sweep_begin(tl_sweep_iter_t *it, const tl_step_t *sweep)
{
    it->st = sweep;
    it->xi = 0;
    it->si = 0;
    it->nx = tl_range_count(sweep->u.sweep.x.r);
    it->ns = (sweep->u.sweep.series.kind == TL_AXIS_NONE)
                 ? 1
                 : tl_range_count(sweep->u.sweep.series.r);
}

bool tl_sweep_next(tl_sweep_iter_t *it, float *x, float *series, bool *new_series)
{
    if (it->nx <= 0 || it->ns <= 0) return false;
    if (it->si >= it->ns) return false;

    const tl_step_t *s = it->st;
    *new_series = (it->xi == 0);
    *x = s->u.sweep.x.r.start + s->u.sweep.x.r.step * (float)it->xi;
    *series = (s->u.sweep.series.kind == TL_AXIS_NONE)
                  ? 0.0f
                  : s->u.sweep.series.r.start + s->u.sweep.series.r.step * (float)it->si;

    it->xi++;
    if (it->xi >= it->nx) {
        it->xi = 0;
        it->si++;
    }
    return true;
}

float tl_pct(float measured, float nominal)
{
    if (nominal <= 0.0f) return 0.0f;
    return 100.0f * measured / nominal;
}

tl_verdict_t tl_classify(float measured, float nominal, float good_pct)
{
    float p = tl_pct(measured, nominal);
    if (p >= good_pct) return TL_VERDICT_GOOD;
    if (p >= good_pct - 20.0f) return TL_VERDICT_WEAK;
    return TL_VERDICT_BAD;
}

float tl_gm_two_point(float ia1_ma, float ia2_ma, float delta_vg)
{
    if (delta_vg == 0.0f) return 0.0f;
    return (ia2_ma - ia1_ma) / delta_vg;
}
