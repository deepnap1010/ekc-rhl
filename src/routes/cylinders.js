import { Router } from "express";
import { Cylinder } from "../models/Cylinder.js";
import { Telemetry } from "../models/Telemetry.js";
import { Quarantine } from "../models/Quarantine.js";

const router = Router();

// GET /api/v1/cylinders  — master list (optionally filter by type)
router.get("/cylinders", async (req, res) => {
  try {
    const filter = {};
    if (req.query.type) filter.cylinderType = req.query.type;
    if (req.query.active) filter.isActive = req.query.active === "true";
    const list = await Cylinder.find(filter).sort({ lastSeenAt: -1 }).lean();
    res.json({ success: true, count: list.length, cylinders: list });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/v1/cylinders/:id  — single master record
router.get("/cylinders/:id", async (req, res) => {
  try {
    const c = await Cylinder.findOne({ cylinderId: req.params.id }).lean();
    if (!c) return res.status(404).json({ success: false, error: "Not found" });
    res.json({ success: true, cylinder: c });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/v1/telemetry/:id  — latest N readings for a cylinder
router.get("/telemetry/:id", async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit) || 50, 500);
    const q = { cylinderId: req.params.id };
    if (req.query.from || req.query.to) {
      q.timestamp = {};
      if (req.query.from) q.timestamp.$gte = new Date(req.query.from);
      if (req.query.to) q.timestamp.$lte = new Date(req.query.to);
    }
    const rows = await Telemetry.find(q).sort({ timestamp: -1 }).limit(limit).lean();
    res.json({ success: true, count: rows.length, telemetry: rows });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/v1/telemetry/:id/latest  — single most recent reading
router.get("/telemetry/:id/latest", async (req, res) => {
  try {
    const row = await Telemetry.findOne({ cylinderId: req.params.id })
      .sort({ timestamp: -1 })
      .lean();
    if (!row) return res.status(404).json({ success: false, error: "No telemetry yet" });
    res.json({ success: true, telemetry: row });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/v1/flagged  — telemetry that arrived with missing/odd fields
router.get("/flagged", async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit) || 50, 500);
    const rows = await Telemetry.find({ "flags.0": { $exists: true } })
      .sort({ receivedAt: -1 })
      .limit(limit)
      .lean();
    res.json({ success: true, count: rows.length, telemetry: rows });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/v1/quarantine  — requests that couldn't be parsed as JSON
router.get("/quarantine", async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit) || 50, 500);
    const rows = await Quarantine.find().sort({ createdAt: -1 }).limit(limit).lean();
    res.json({ success: true, count: rows.length, quarantine: rows });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

export default router;
