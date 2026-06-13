import mongoose from "mongoose";

/**
 * Dead-letter store for requests we could NOT parse as JSON (or otherwise
 * failed before becoming telemetry). During discovery we never silently drop
 * a request: we keep the raw bytes so we can see exactly what the PLC sent.
 */
const quarantineSchema = new mongoose.Schema(
  {
    raw: { type: String }, // raw request body as text
    reason: { type: String, index: true }, // e.g. "json_parse_failed"
    path: { type: String },
    meta: { type: mongoose.Schema.Types.Mixed, default: {} }, // ip, content-type, error
  },
  { strict: false, timestamps: true }
);

export const Quarantine = mongoose.model("Quarantine", quarantineSchema);
