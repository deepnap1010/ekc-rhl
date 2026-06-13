import mongoose from "mongoose";

/**
 * Data-driven schema definitions per cylinder type.
 * Populated AFTER discovery phase. The frontend reads these to render
 * dashboard cards dynamically — no code change needed to support a new type.
 */
const fieldSchema = new mongoose.Schema(
  {
    key: { type: String, required: true }, // e.g. "pressure_bar"
    label: { type: String, required: true }, // e.g. "Pressure"
    unit: { type: String, default: "" }, // e.g. "bar"
    dataType: { type: String, default: "number" }, // number | string | boolean
    min: { type: Number },
    max: { type: Number },
  },
  { _id: false }
);

const schemaDefSchema = new mongoose.Schema(
  {
    cylinderType: { type: String, required: true, unique: true, index: true },
    fields: { type: [fieldSchema], default: [] },
    version: { type: Number, default: 1 },
  },
  { timestamps: true }
);

export const SchemaDef = mongoose.model("SchemaDef", schemaDefSchema);
