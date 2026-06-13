import mongoose from "mongoose";

/**
 * Cylinder master registry.
 * Fixed identity: cylinderId + cylinderName.
 * Auto-created on first telemetry payload (upsert), can be enriched later.
 */
const cylinderSchema = new mongoose.Schema(
  {
    cylinderId: { type: String, required: true, unique: true, index: true },
    cylinderName: { type: String, required: true },
    cylinderType: { type: String, default: "UNKNOWN", index: true }, // CNG / OXYGEN / HYDROGEN / CO2 ...
    plant: { type: String, default: "" },
    isActive: { type: Boolean, default: true },
    registeredAt: { type: Date, default: Date.now },
    lastSeenAt: { type: Date, default: Date.now },
    payloadCount: { type: Number, default: 0 },
  },
  { strict: false, timestamps: true }
);

export const Cylinder = mongoose.model("Cylinder", cylinderSchema);
