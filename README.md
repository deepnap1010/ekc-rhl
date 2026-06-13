# EKC Cylinder Telemetry API
**ITSYBIZZ AI Private Limited** — dynamic telemetry ingestion for Everest Kanto Cylinder.

**Live:** https://ekc-rhl.onrender.com

## The approach (discovery phase)
We are in the **discovery phase**: capture real machine data first, design the
schema later. Therefore **nothing is rejected and nothing is lost**.

- All sensor data is FLEXIBLE — the PLC sends whatever its cylinder produces.
  Loose top-level keys are folded into `data`; an explicit `data` object is kept as-is.
- `cylinderId` + `cylinderName` are the preferred identity, but they are **SOFT**:
  a payload missing them is still stored and tagged with a `flag` (e.g.
  `missing_cylinderId`) so you can review it — never dropped.
- The untouched original body is preserved verbatim in `raw` as ground truth.
- Requests that aren't even valid JSON are saved to a **quarantine** store
  instead of being discarded.

After a few days of live data, hit `/discover` to see exactly what each cylinder
type sends, then lock proper per-type schemas via `PUT /schema/:type`.

## Setup (local)
1. `cp .env.example .env` and fill `MONGO_URI` (Atlas). `INGEST_API_KEY` is optional.
2. `npm install`
3. `npm start`  (or `npm run dev` for auto-reload)

## Environment variables
| Var | Required | Notes |
|---|---|---|
| `MONGO_URI` | **yes** | Atlas connection string. Server exits if missing. |
| `INGEST_API_KEY` | no | If set, ingest requires header `x-api-key: <key>`. **If unset, ingest is OPEN.** |
| `PORT` | no | Defaults to 5000. On Render, leave unset — the platform injects it. |

## Endpoints
| Method | Path | Purpose |
|---|---|---|
| POST | /api/v1/ingest | Single payload (PLC sends here) |
| POST | /api/v1/ingest/batch | Array of payloads (`[...]` or `{items:[...]}`) |
| GET  | /api/v1/cylinders | Master list (auto-registered) `?type=&active=` |
| GET  | /api/v1/cylinders/:id | One cylinder |
| GET  | /api/v1/telemetry/:id | Latest N readings (`?limit=&from=&to=`) |
| GET  | /api/v1/telemetry/:id/latest | Most recent reading |
| GET  | /api/v1/flagged | Payloads stored with a flag (missing/odd fields) |
| GET  | /api/v1/quarantine | Requests that failed to parse as JSON |
| GET  | /api/v1/discover | **Discover what fields each type sends** (`?by=type\|cylinder`) |
| GET  | /api/v1/schema | All locked schema definitions |
| PUT  | /api/v1/schema/:type | Lock/update a type's schema (post-discovery) |
| GET  | /health | Health check |

## Payload contract (give this to EKC PLC engineers)
```
POST https://ekc-rhl.onrender.com/api/v1/ingest
Headers: Content-Type: application/json
         x-api-key: <key>      # only if INGEST_API_KEY is configured
```
```json
{
  "cylinderId": "EKC-CNG-001",
  "cylinderName": "CNG Type-3 35L",
  "cylinderType": "CNG",
  "timestamp": "2026-06-13T10:00:00Z",
  "data": { "pressure_bar": 200, "temperature_c": 35, "fill_level_pct": 85 }
}
```
`cylinderId` / `cylinderName` are recommended (they enable per-cylinder history
and the master registry) but not enforced — anything you send is stored. Put all
sensor readings inside `data`.

## Deployment (Render)
This repo includes `render.yaml`, so you can deploy via **New → Blueprint** and
point it at this repo, or configure a Web Service manually:

- **Build command:** `npm install`
- **Start command:** `npm start`
- **Health check path:** `/health`
- **Env vars:** set `MONGO_URI` (and optionally `INGEST_API_KEY`). Do **not** set `PORT`.

### MongoDB Atlas network access
Render's free tier uses dynamic outbound IPs, so in Atlas → **Network Access**
add `0.0.0.0/0` (the DB is still protected by username/password). On a paid
Render plan you can instead allow only Render's static outbound IPs.

### ⚠️ Free tier note
Free web services spin down after ~15 min idle and cold-start (~50s) on the next
request — telemetry sent during a cold start can be lost. Use the **Starter**
plan (always-on) before production traffic, or have the PLC/gateway retry on failure.
