# OpenTube firmware

## Status: split between tested core and untested shell

**Host-tested (real, CI-enforced):**
- `components/interpreter/` — recipe structs, sweep iterator, verdict math
- `components/engine/` — staticPoint + sweep execution against the HAL
- `components/supervisor/` — safety state machine (HV only in READY/PULSE, relay changes only cold)
- `components/hal/hal_mock.c` — synthetic tube model for host tests
- `host_tests/` — `make -C firmware/host_tests` builds with `-Wall -Wextra -Werror` and runs everything

**Untested skeleton (never compiled against ESP-IDF, never on hardware):**
- `main/main.c`, `components/hal/hal_esp32.c`, all CMake/sdkconfig/partition files

Every stub in the untested code returns a fault, so flashing it cannot energize anything. Phase 3 bring-up replaces the stubs with real peripherals per the map in `hal_esp32.c` and the electrical spec in `hardware/README.md`.

## Design rule

The measurement logic is portable C with zero ESP-IDF dependencies. If you're adding behavior, add it to the portable core with a host test first; the target shell only wires peripherals to the HAL interface.
