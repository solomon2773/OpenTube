// =============================================================================
// OpenTube firmware entry point - UNTESTED SKELETON
// =============================================================================
// Never compiled against a real ESP-IDF toolchain yet (Phase 3 work).
// The intent is documented so bring-up is mechanical:
//   core 0: WiFi + esp_http_server (REST /api/* + WebSocket /ws, same
//           protocol as mock/server.mjs and docs/api.md)
//   core 1: measurement task owning the supervisor + engine, fed by a
//           command queue; streams points back over a result queue.
// Tube definitions live on the "tubes" SPIFFS partition as the same JSON
// files as tubes/ in the repo, validated on load against schema v2.
// =============================================================================
#include <stdio.h>
#include "nvs_flash.h"
#include "esp_event.h"
#include "esp_netif.h"

#include "../components/supervisor/supervisor.h"

void app_main(void)
{
    // --- non-volatile storage -------------------------------------------------
    esp_err_t err = nvs_flash_init();
    if (err == ESP_ERR_NVS_NO_FREE_PAGES || err == ESP_ERR_NVS_NEW_VERSION_FOUND) {
        ESP_ERROR_CHECK(nvs_flash_erase());
        ESP_ERROR_CHECK(nvs_flash_init());
    }
    ESP_ERROR_CHECK(esp_event_loop_create_default());
    ESP_ERROR_CHECK(esp_netif_init());

    tl_state_t state = TL_ST_BOOT;

    // TODO(phase3): WiFi provisioning (softAP first boot -> STA credentials
    //               in NVS), mDNS as opentube.local.
    // TODO(phase3): mount web + tubes SPIFFS partitions.
    // TODO(phase3): start esp_http_server; serve web bundle; register
    //               /api/tubes, /api/tubes/:id, /api/bases, /api/device and
    //               the /ws WebSocket handler (protocol: docs/api.md).
    // TODO(phase3): spawn measurement task on core 1 with supervisor + engine
    //               (components are host-tested; wire hal_esp32 here).
    // TODO(phase3): watchdog + fault comparator ISR -> TL_EV_FAULT.

    state = tl_supervisor_next(state, TL_EV_INIT_OK);
    printf("OpenTube boot: state=%s (skeleton build - no HV functionality)\n",
           tl_state_name(state));
}
