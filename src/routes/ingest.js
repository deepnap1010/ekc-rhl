import { Router } from "express";
import { Cylinder } from "../models/Cylinder.js";
import { Telemetry } from "../models/Telemetry.js";
import { apiKeyAuth } from "../middleware/auth.js";

const router = Router();

/**
 * Store one payload as telemetry + (when identifiable) upsert the cylinder master.
 * DISCOVERY PHASE: nothing is required and nothing is rejected. We capture the
 * untouched original in `raw`, fold known fields out, and flag anything missing
 * so it can be reviewed later — but the data is always persisted.
 */
async function processPayload(body, meta = {}) {
  const src = body && typeof body === "object" ? body : {};
  const { cylinderId, cylinderName, cylinderType, timestamp, data, ...rest } = src;

  // Flexible catch-all: prefer explicit `data` object, else fold loose keys in.
  const payloadData =
    data && typeof data === "object" && !Array.isArray(data) ? data : rest;

  const type = cylinderType || "UNKNOWN";

  // Record what's missing instead of rejecting the payload.
  const flags = [];
  if (!cylinderId) flags.push("missing_cylinderId");
  if (!cylinderName) flags.push("missing_cylinderName");
  if (body == null || typeof body !== "object") flags.push("non_object_body");

  // Device time: keep it only if it parses to a real date.
  let deviceTime = new Date();
  if (timestamp) {
    const parsed = new Date(timestamp);
    if (!Number.isNaN(parsed.getTime())) deviceTime = parsed;
    else flags.push("bad_timestamp");
  }

  // Only touch the master registry when we actually have an id to key on.
  if (cylinderId) {
    await Cylinder.updateOne(
      { cylinderId },
      {
        $setOnInsert: { cylinderId, registeredAt: new Date(), isActive: true },
        $set: {
          ...(cylinderName ? { cylinderName } : {}),
          lastSeenAt: new Date(),
          ...(cylinderType ? { cylinderType: type } : {}),
        },
        $inc: { payloadCount: 1 },
      },
      { upsert: true }
    );
  }

  const doc = await Telemetry.create({
    cylinderId,
    cylinderName,
    cylinderType: type,
    timestamp: deviceTime,
    receivedAt: new Date(),
    data: payloadData,
    raw: src, // untouched ground truth
    flags,
    meta,
  });

  return { id: doc._id, flags };
}

// Lightweight per-request context we attach to stored docs for traceability.
function reqMeta(req) {
  return {
    ip: req.ip,
    contentType: req.header("content-type") || "",
  };
}

// POST /api/v1/ingest  — single payload (never rejected during discovery)
router.post("/ingest", apiKeyAuth, async (req, res) => {
  try {
    const result = await processPayload(req.body, reqMeta(req));
    res.status(201).json({ success: true, id: result.id, flags: result.flags });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/v1/ingest/batch  — array of payloads
router.post("/ingest/batch", apiKeyAuth, async (req, res) => {
  try {
    const items = Array.isArray(req.body) ? req.body : req.body?.items;
    if (!Array.isArray(items)) {
      return res.status(400).json({ success: false, error: "Expected an array of payloads" });
    }
    const meta = reqMeta(req);
    const results = [];
    for (const item of items) {
      results.push(await processPayload(item, meta));
    }
    const accepted = results.filter((r) => r.id).length;
    const flagged = results.filter((r) => r.flags && r.flags.length).length;
    res.status(201).json({ success: true, accepted, flagged, total: items.length, results });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

export default router;
