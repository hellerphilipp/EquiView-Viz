# EquiView Ride Export Format

**File extension:** `.json`
**Filename pattern:** `ride-<UUID>.json`
**Encoding:** UTF-8 JSON, pretty-printed.
**Dates:** All date fields are ISO 8601 strings with UTC offset (e.g. `"2026-03-08T14:32:00Z"`).
**Nullables:** `endTime` may be `null` (ride still in progress at export time).

---

## Top-level object

| Field | Type | Notes |
|---|---|---|
| `horse` | `HorseSnapshot` | See below |
| `ride` | `RideSnapshot` | See below |
| `exportedAt` | ISO 8601 string | Wall-clock time of export |
| `appVersion` | string | iOS app short version string, e.g. `"1.0"` |

---

## `HorseSnapshot`

| Field | Type | Notes |
|---|---|---|
| `id` | UUID string | |
| `name` | string | |
| `createdAt` | ISO 8601 string | |
| `heightAtWithers` | number \| `null` | Height at withers in centimetres |
| `gender` | `"mare"` \| `"gelding"` \| `null` | |
| `birthYear` | integer \| `null` | Four-digit year |
| `isIcelandic` | boolean | |

---

## `RideSnapshot`

| Field | Type | Notes |
|---|---|---|
| `id` | UUID string | |
| `startTime` | ISO 8601 string | |
| `endTime` | ISO 8601 string \| `null` | Null if ride was not ended |
| `heartRateSamples` | `HeartRateSample[]` | May be empty |
| `gpsSamples` | `GPSSample[]` | May be empty |
| `rrSamples` | `RRSample[]` | May be empty |
| `accSamples` | `AccSample[]` | May be empty |

---

## `HeartRateSample`

| Field | Type | Notes |
|---|---|---|
| `timestamp` | ISO 8601 string | |
| `bpm` | integer (0–255) | |
| `contactStatus` | boolean | Polar sensor contact quality |

---

## `GPSSample`

| Field | Type | Notes |
|---|---|---|
| `timestamp` | ISO 8601 string | |
| `latitude` | number (degrees) | |
| `longitude` | number (degrees) | |
| `altitude` | number (metres) | |
| `horizontalAccuracy` | number (metres) | |
| `speed` | number (m/s) | |

---

## `RRSample`

| Field | Type | Notes |
|---|---|---|
| `timestamp` | ISO 8601 string | Wall-clock time of the HR event |
| `rrsMs` | integer[] | 1–2 RR intervals in milliseconds for this heartbeat event |

---

## `AccSample`

| Field | Type | Notes |
|---|---|---|
| `timestamp` | ISO 8601 string | Wall-clock time (anchor-converted for cross-stream alignment) |
| `polarTimestamp` | integer (uint64) | Raw Polar nanoseconds since 2000-01-01; sub-ms precision |
| `x` | integer (int32) | Accelerometer X axis in milliG (includes gravity) |
| `y` | integer (int32) | Accelerometer Y axis in milliG |
| `z` | integer (int32) | Accelerometer Z axis in milliG |

---

## Notes for readers

- All sample arrays are ordered chronologically.
- `accSamples` are recorded at high frequency (Polar H10 default: 25 Hz, 8G range); expect hundreds to thousands of entries per minute.
- `rrSamples` arrive event-driven (one entry per detected heartbeat); `rrsMs` usually has 1 value but may have 2 if two beats were batched.
- `polarTimestamp` in `AccSample` is the authoritative high-precision clock for accelerometer data; `timestamp` is the iOS-converted wall-clock equivalent suitable for cross-stream alignment with GPS and HR data.
- Cross-referencing streams: join on `timestamp` by finding the nearest sample within an acceptable tolerance (e.g. ±500 ms for HR, ±1 s for GPS).
