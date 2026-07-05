CC ?= gcc
CFLAGS = -Wall -Wextra -Werror -O2 -std=c11
SRC = ../components/interpreter/interpreter.c \
      ../components/engine/engine.c \
      ../components/supervisor/supervisor.c \
      ../components/hal/hal_mock.c

.PHONY: all clean
all: test_core
	./test_core

test_core: test_core.c $(SRC)
	$(CC) $(CFLAGS) $^ -o $@ -lm

clean:
	rm -f test_core
