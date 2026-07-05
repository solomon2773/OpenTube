// Host tests for the portable firmware core. Plain assert-based, run by
// `make -C firmware/host_tests` (used in CI). No ESP-IDF required.
#include <assert.h>
#include <math.h>
#include <stdio.h>
#include "../components/interpreter/interpreter.h"
#include "../components/engine/engine.h"
#include "../components/hal/hal_mock.h"
#include "../components/supervisor/supervisor.h"

static int approx(float a, float b, float tol) { return fabsf(a - b) <= tol; }

static void test_ranges(void)
{
    assert(tl_range_count((tl_range_t){0, 300, 20}) == 16);
    assert(tl_range_count((tl_range_t){0, -4, -0.5f}) == 9);
    assert(tl_range_count((tl_range_t){0, 10, -1}) == 0);   // wrong direction
    assert(tl_range_count((tl_range_t){5, 5, 1}) == 1);     // degenerate single point
    assert(tl_range_count((tl_range_t){0, 10, 0}) == 0);    // zero step
    printf("ok   range counts\n");
}

static void test_sweep_iter(void)
{
    tl_step_t st = {.kind = TL_STEP_SWEEP};
    st.u.sweep.x = (tl_axis_t){TL_AXIS_VA, {0, 300, 20}};       // 16 points
    st.u.sweep.series = (tl_axis_t){TL_AXIS_VG, {0, -4, -0.5f}}; // 9 traces

    tl_sweep_iter_t it;
    tl_sweep_begin(&it, &st);
    int points = 0, traces = 0;
    float x, s;
    bool ns;
    float last_series = 1e9f;
    while (tl_sweep_next(&it, &x, &s, &ns)) {
        points++;
        if (ns) {
            traces++;
            assert(s < last_series || traces == 1); // vg walks negative
            last_series = s;
        }
    }
    assert(points == 16 * 9);
    assert(traces == 9);

    // no series axis -> a single trace
    st.u.sweep.series.kind = TL_AXIS_NONE;
    tl_sweep_begin(&it, &st);
    points = 0;
    while (tl_sweep_next(&it, &x, &s, &ns)) points++;
    assert(points == 16);
    printf("ok   sweep iterator\n");
}

static void test_classify(void)
{
    assert(tl_classify(100, 100, 70) == TL_VERDICT_GOOD);
    assert(tl_classify(70, 100, 70) == TL_VERDICT_GOOD);   // boundary inclusive
    assert(tl_classify(69.9f, 100, 70) == TL_VERDICT_WEAK);
    assert(tl_classify(50, 100, 70) == TL_VERDICT_WEAK);   // good_pct - 20 inclusive
    assert(tl_classify(49.9f, 100, 70) == TL_VERDICT_BAD);
    assert(tl_classify(10, 0, 70) == TL_VERDICT_BAD);      // nominal 0 guarded
    assert(approx(tl_gm_two_point(1.0f, 2.6f, 1.0f), 1.6f, 1e-5f));
    printf("ok   classify + gm\n");
}

static void test_engine_static_point(void)
{
    // 12AX7-ish synthetic triode: mu 100, calibrated to 1.2 mA at 250 V / -2 V.
    tl_hal_mock_t m = {0};
    tl_hal_t hal;
    tl_hal_mock_calibrate_triode(&m, 100.0f, 250.0f, -2.0f, 1.2f);
    tl_hal_mock_init(&hal, &m);

    tl_step_t st = {.kind = TL_STEP_STATIC_POINT};
    st.u.sp.va = 250.0f;
    st.u.sp.vg = -2.0f;
    st.u.sp.has_vg = true;
    st.u.sp.nom_ia_ma = 1.2f;
    st.u.sp.nom_gm_ma_v = 1.6f;
    st.u.sp.good_pct = 70.0f;
    st.u.sp.i_max_ma = 20.0f;

    tl_sp_result_t r;
    assert(tl_engine_static_point(&hal, &st, &r) == 0);
    assert(approx(r.ia_pct, 100.0f, 1.0f)); // calibrated point reproduces nominal
    assert(r.gm_ma_v > 0.0f);
    assert(r.verdict == TL_VERDICT_GOOD);
    assert(m.discharges >= 1); // banks always discharged after a step

    // Compliance trip: absurdly low limit must return -2 and discharge.
    st.u.sp.i_max_ma = 0.5f;
    int disch_before = m.discharges;
    assert(tl_engine_static_point(&hal, &st, &r) == -2);
    assert(m.discharges == disch_before + 1);
    printf("ok   engine staticPoint (ia_pct=%.1f, gm=%.2f mA/V)\n", (double)r.ia_pct, (double)r.gm_ma_v);
}

struct sweep_cap { int points, traces; float max_ia; };
static void sweep_cb(void *user, bool ns, float series, float x, float ia, float ig2)
{
    (void)series; (void)x; (void)ig2;
    struct sweep_cap *c = user;
    c->points++;
    if (ns) c->traces++;
    if (ia > c->max_ia) c->max_ia = ia;
}

static void test_engine_sweep(void)
{
    tl_hal_mock_t m = {0};
    tl_hal_t hal;
    tl_hal_mock_calibrate_triode(&m, 100.0f, 250.0f, -2.0f, 1.2f);
    tl_hal_mock_init(&hal, &m);

    tl_step_t st = {.kind = TL_STEP_SWEEP};
    st.u.sweep.x = (tl_axis_t){TL_AXIS_VA, {0, 300, 20}};
    st.u.sweep.series = (tl_axis_t){TL_AXIS_VG, {0, -4, -0.5f}};
    st.u.sweep.i_max_ma = 2.0f;

    struct sweep_cap cap = {0, 0, 0.0f};
    assert(tl_engine_sweep(&hal, &st, sweep_cb, &cap) == 0);
    assert(cap.points == 16 * 9);
    assert(cap.traces == 9);
    assert(cap.max_ia <= 2.0f + 1e-6f); // soft compliance clamp respected
    printf("ok   engine sweep (%d points, %d traces)\n", cap.points, cap.traces);
}

static void test_supervisor(void)
{
    tl_state_t s = TL_ST_BOOT;
    s = tl_supervisor_next(s, TL_EV_INIT_OK);       assert(s == TL_ST_IDLE);
    s = tl_supervisor_next(s, TL_EV_START);         assert(s == TL_ST_PIN_CHECK);
    s = tl_supervisor_next(s, TL_EV_PINS_OK);       assert(s == TL_ST_HEATING);
    s = tl_supervisor_next(s, TL_EV_HEATER_STABLE); assert(s == TL_ST_READY);
    s = tl_supervisor_next(s, TL_EV_ARM_PULSE);     assert(s == TL_ST_PULSE);
    s = tl_supervisor_next(s, TL_EV_PULSE_DONE);    assert(s == TL_ST_READY);
    s = tl_supervisor_next(s, TL_EV_RUN_COMPLETE);  assert(s == TL_ST_DISCHARGE);
    s = tl_supervisor_next(s, TL_EV_DISCHARGED);    assert(s == TL_ST_IDLE);

    // Illegal transitions hold state.
    assert(tl_supervisor_next(TL_ST_BOOT, TL_EV_START) == TL_ST_BOOT);
    assert(tl_supervisor_next(TL_ST_HEATING, TL_EV_ARM_PULSE) == TL_ST_HEATING);

    // Fault dominates from anywhere, clears to IDLE only.
    assert(tl_supervisor_next(TL_ST_PULSE, TL_EV_FAULT) == TL_ST_FAULT);
    assert(tl_supervisor_next(TL_ST_FAULT, TL_EV_ARM_PULSE) == TL_ST_FAULT);
    assert(tl_supervisor_next(TL_ST_FAULT, TL_EV_FAULT_CLEARED) == TL_ST_IDLE);

    // Permission predicates encode the two hard invariants.
    assert(tl_hv_permitted(TL_ST_READY) && tl_hv_permitted(TL_ST_PULSE));
    assert(!tl_hv_permitted(TL_ST_IDLE) && !tl_hv_permitted(TL_ST_HEATING) && !tl_hv_permitted(TL_ST_FAULT));
    assert(tl_relay_change_permitted(TL_ST_IDLE) && tl_relay_change_permitted(TL_ST_PIN_CHECK));
    assert(!tl_relay_change_permitted(TL_ST_READY) && !tl_relay_change_permitted(TL_ST_PULSE));
    printf("ok   supervisor state machine\n");
}

int main(void)
{
    test_ranges();
    test_sweep_iter();
    test_classify();
    test_engine_static_point();
    test_engine_sweep();
    test_supervisor();
    printf("\nall firmware host tests passed\n");
    return 0;
}
