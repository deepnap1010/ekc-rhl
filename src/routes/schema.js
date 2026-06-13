import { Router } from "express";
import { Telemetry } from "../models/Telemetry.js";
import { SchemaDef } from "../models/SchemaDef.js";

const router = Router();

/**
 * GET /api/v1/discover
 * THE core endpoint for your problem. Scans telemetry and reports, per
 * cylinderType (and per cylinderId), which data keys are actually arriving,
 * with a sample value and inferred type. Run this after a few days of data
 * to design proper per-type schemas.
 */
router.get("/discover", async (req, res) => {
  try {
    const groupBy = req.query.by === "cylinder" ? "$cylinderId" : "$cylinderType";

    const pipeline = [
      { $project: { groupKey: groupBy, kv: { $objectToArray: "$data" } } },
      { $unwind: "$kv" },
      {
        $group: {
          _id: { group: "$groupKey", key: "$kv.k" },
          count: { $sum: 1 },
          sample: { $last: "$kv.v" },
          types: { $addToSet: { $type: "$kv.v" } },
        },
      },
      {
        $group: {
          _id: "$_id.group",
          fields: {
            $push: {
              key: "$_id.key",
              seen: "$count",
              sample: "$sample",
              valueTypes: "$types",
            },
          },
          totalReadings: { $sum: "$count" },
        },
      },
      { $sort: { _id: 1 } },
    ];

    const result = await Telemetry.aggregate(pipeline);
    res.json({
      success: true,
      groupedBy: req.query.by === "cylinder" ? "cylinderId" : "cylinderType",
      groups: result.map((g) => ({
        group: g._id,
        fieldCount: g.fields.length,
        fields: g.fields.sort((a, b) => a.key.localeCompare(b.key)),
      })),
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/v1/schema  — all locked schema definitions (frontend reads these)
router.get("/schema", async (req, res) => {
  try {
    const defs = await SchemaDef.find().lean();
    res.json({ success: true, count: defs.length, definitions: defs });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/v1/schema/:type  — one type's definition
router.get("/schema/:type", async (req, res) => {
  try {
    const def = await SchemaDef.findOne({ cylinderType: req.params.type }).lean();
    if (!def) return res.status(404).json({ success: false, error: "No schema for this type" });
    res.json({ success: true, definition: def });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// PUT /api/v1/schema/:type  — lock / update a type's schema after discovery
router.put("/schema/:type", async (req, res) => {
  try {
    const { fields } = req.body;
    if (!Array.isArray(fields)) {
      return res.status(400).json({ success: false, error: "fields array required" });
    }
    const def = await SchemaDef.findOneAndUpdate(
      { cylinderType: req.params.type },
      { $set: { fields }, $inc: { version: 1 } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    res.json({ success: true, definition: def });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

export default router;
