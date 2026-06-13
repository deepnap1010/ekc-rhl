# EKC Cylinder Telemetry API
**ITSYBIZZ AI Private Limited** — dynamic telemetry ingestion for Everest Kanto Cylinder.

## The approach
Cylinder identity (`cylinderId` + `cylinderName`) is FIXED. All sensor data is
FLEXIBLE — PLC engineers send whatever their cylinder produces inside a `data`
object. Nothing is rejected (`strict: false`). After a few days of live data,
hit `/discover` to see exactly what each cylinder type sends, then lock proper
per-type schemas via `PUT /schema/:type`.

## Setup
1. `cp .env.example .env` and fill MONGO_URI (Atlas) + INGEST_API_KEY
2. `npm install`
3. `npm start`

## Endpoints
| Method | Path | Purpose |
|---|---|---|
| POST | /api/v1/ingest | Single payload (PLC sends here) |
| POST | /api/v1/ingest/batch | Array of payloads |
| GET  | /api/v1/cylinders | Master list (auto-registered) |
| GET  | /api/v1/cylinders/:id | One cylinder |
| GET  | /api/v1/telemetry/:id | Latest N readings (?limit=&from=&to=) |
| GET  | /api/v1/telemetry/:id/latest | Most recent reading |
| GET  | /api/v1/discover | **Discover what fields each type sends** (?by=type|cylinder) |
| GET  | /api/v1/schema | All locked schema definitions |
| PUT  | /api/v1/schema/:type | Lock/update a type's schema |

## Payload contract (give this to EKC PLC engineers)
POST https://your-api.onrender.com/api/v1/ingest
Headers: Content-Type: application/json, x-api-key: <key>
```json
{
  "cylinderId": "EKC-CNG-001",
  "cylinderName": "CNG Type-3 35L",
  "cylinderType": "CNG",
  "timestamp": "2026-06-13T10:00:00Z",
  "data": { "pressure_bar": 200, "temperature_c": 35, "fill_level_pct": 85 }
}
```
Required: cylinderId, cylinderName. Everything else goes inside `data`.
