# OpenTube firmware - ESP-IDF project shell.
# STATUS: UNTESTED SKELETON. The portable core (interpreter, engine,
# supervisor) is host-tested via host_tests/; this IDF wrapper has not been
# compiled against a real toolchain yet. Expect bring-up work in Phase 3.
cmake_minimum_required(VERSION 3.16)
include($ENV{IDF_PATH}/tools/cmake/project.cmake)
project(opentube)
