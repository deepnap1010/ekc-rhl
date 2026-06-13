import mongoose from "mongoose";

/**
 * Append-only telemetry.
 * DISCOVERY PHASE: nothing is required and nothing is ever rejected.
 * `cylinderId` / `cylinderName` are SOFT — if a payload arrives without them
 * we still store it (and record a flag) so no machine data is ever lost while
 * we are still learning the PLC payload shape.
 * Everything the PLC sends lands inside `data` (Mixed); the untouched original
 * body is also kept verbatim in `raw` as ground truth.
 */
const telemetrySchema = new mongoose.Schema(
  {
    cylinderId: { type: String, index: true },
    cylinderName: { type: String },
    cylinderType: { type: String, default: "UNKNOWN" },
    timestamp: { type: Date, default: Date.now }, // device/PLC time
    receivedAt: { type: Date, default: Date.now }, // server time
    data: { type: mongoose.Schema.Types.Mixed, default: {} },
    raw: { type: mongoose.Schema.Types.Mixed }, // untouched original payload
    flags: { type: [String], default: [] }, // e.g. "missing_cylinderId"
    meta: { type: mongoose.Schema.Types.Mixed, default: {} }, // source ip, content-type
  },
  { strict: false, timestamps: true }
);

// Surface payloads we couldn't fully identify, for the discovery dashboard.
telemetrySchema.index({ flags: 1, receivedAt: -1 });

// Fast time-series reads per cylinder
telemetrySchema.index({ cylinderId: 1, timestamp: -1 });
telemetrySchema.index({ receivedAt: -1 });

export const Telemetry = mongoose.model("Telemetry", telemetrySchema);
