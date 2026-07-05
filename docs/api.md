# Device API

Served by the instrument (and byte-identical from `mock/server.mjs`). Everything is JSON. Schema version appears in `/api/device`; breaking changes bump it.

## REST

| Method + path | Returns |
|---|---|
| `GET /api/tubes` | Summary list: `{id, name, aliases, base, type, draft, verified, datasheet, heater:{v[], i_a, dh}}` |
| `GET /api/tubes/:id` | Full tube definition (schema v2 document) |
| `GET /api/bases` | The socket/base registry + hardware envelope |
| `GET /api/device` | `{device, fw, schema, state}` |

## WebSocket `/ws`

Client → device:

| Message | Meaning |
|---|---|
| `{"type":"run","tubeId":"el34"}` | Run the tube's full recipe list |
| `{"type":"run","tubeId":"el34","confirmUnverified":true}` | Re-run after the confirm gate |

Device → client:

| Message | Meaning |
|---|---|
| `{"type":"hello","device","fw"}` | On connect |
| `{"type":"status","state"}` | Supervisor state changes (`PIN_CHECK`, `HEATING`, `READY`, `IDLE`…) |
| `{"type":"confirm","reason","message"}` | Definition is unverified/blocked; nothing was energized. Re-send `run` with the confirmation flag after checking the pinout |
| `{"type":"step","index","step"}` | Recipe step started |
| `{"type":"point","stepIndex","section","series","x","ia_ma","ig2_ma"}` | Streaming sweep point |
| `{"type":"result","stepIndex","section?","data"}` | Step result (per section where applicable) |
| `{"type":"verdict","overall","items":[{label,value,pass}]}` | `GOOD` / `WEAK` / `BAD` + line items |
| `{"type":"error","error"}` | Request rejected (busy, unknown tube, draft…) |

Contract notes: drafts are never runnable; unverified definitions always hit the confirm gate; points may arrive at high rate — clients should throttle rendering (the reference web app redraws at ~8 Hz).
