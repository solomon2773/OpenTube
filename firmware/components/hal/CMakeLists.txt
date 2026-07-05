# hal_mock.c is host-test only; the IDF build gets the real HAL.
idf_component_register(SRCS "hal_esp32.c" INCLUDE_DIRS "."
                       REQUIRES driver esp_adc)
