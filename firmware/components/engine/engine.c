#include "engine.h"

static int point(const tl_hal_t *h, float va, float vg, float vg2, float *ia, float *ig2)
{
    if (h->set_grid(h->ctx, vg)) return -1;
    if (h->charge(h->ctx, va, vg2)) return -1;
    float va_meas;
    if (h->pulse_measure(h->ctx, &va_meas, ia, ig2)) return -1;
    return 0;
}

int tl_engine_static_point(const tl_hal_t *hal, const tl_step_t *st, tl_sp_result_t *out)
{
    float vg = st->u.sp.has_vg ? st->u.sp.vg : 0.0f;
    float vg2 = st->u.sp.has_vg2 ? st->u.sp.vg2 : 0.0f;
    float imax = st->u.sp.i_max_ma > 0.0f ? st->u.sp.i_max_ma : TL_ENGINE_I_MAX_DEFAULT_MA;
    float ia, ig2;

    if (point(hal, st->u.sp.va, vg, vg2, &ia, &ig2)) return -1;
    if (ia > imax) {
        hal->discharge(hal->ctx);
        return -2;
    }

    // Two-point gm around the operating point.
    float d = 0.25f, i1, i2, scrap;
    if (point(hal, st->u.sp.va, vg - d, vg2, &i1, &scrap)) return -1;
    if (point(hal, st->u.sp.va, vg + d, vg2, &i2, &scrap)) return -1;
    float gm = tl_gm_two_point(i1, i2, 2.0f * d);

    out->ia_ma = ia;
    out->gm_ma_v = gm;
    out->ia_pct = tl_pct(ia, st->u.sp.nom_ia_ma);
    out->verdict = tl_classify(ia, st->u.sp.nom_ia_ma, st->u.sp.good_pct);
    if (st->u.sp.nom_gm_ma_v > 0.0f) {
        out->gm_pct = tl_pct(gm, st->u.sp.nom_gm_ma_v);
        tl_verdict_t gv = tl_classify(gm, st->u.sp.nom_gm_ma_v, st->u.sp.good_pct);
        if (gv > out->verdict) out->verdict = gv; // worst-of: GOOD < WEAK < BAD
    } else {
        out->gm_pct = -1.0f;
    }
    hal->discharge(hal->ctx);
    return 0;
}

int tl_engine_sweep(const tl_hal_t *hal, const tl_step_t *st, tl_point_cb cb, void *user)
{
    float imax = st->u.sweep.i_max_ma > 0.0f ? st->u.sweep.i_max_ma : TL_ENGINE_I_MAX_DEFAULT_MA;
    tl_sweep_iter_t it;
    tl_sweep_begin(&it, st);

    float x, series;
    bool ns;
    while (tl_sweep_next(&it, &x, &series, &ns)) {
        float va = st->u.sweep.has_fixed_va ? st->u.sweep.fixed_va : 0.0f;
        float vg = st->u.sweep.has_fixed_vg ? st->u.sweep.fixed_vg : 0.0f;
        float vg2 = st->u.sweep.has_fixed_vg2 ? st->u.sweep.fixed_vg2 : 0.0f;
        switch (st->u.sweep.x.kind) {
        case TL_AXIS_VA: va = x; break;
        case TL_AXIS_VG: vg = x; break;
        case TL_AXIS_VG2: vg2 = x; break;
        default: break;
        }
        switch (st->u.sweep.series.kind) {
        case TL_AXIS_VA: va = series; break;
        case TL_AXIS_VG: vg = series; break;
        case TL_AXIS_VG2: vg2 = series; break;
        default: break;
        }
        float ia, ig2;
        if (point(hal, va, vg, vg2, &ia, &ig2)) {
            hal->discharge(hal->ctx);
            return -1;
        }
        if (ia > imax) ia = imax;
        cb(user, ns, series, x, ia, ig2);
    }
    hal->discharge(hal->ctx);
    return 0;
}
