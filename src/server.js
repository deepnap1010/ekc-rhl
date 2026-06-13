import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import rateLimit from "express-rate-limit";

import { connectDB } from "./config/db.js";
import { Quarantine } from "./models/Quarantine.js";
import ingestRoutes from "./routes/ingest.js";
import cylinderRoutes from "./routes/cylinders.js";
import schemaRoutes from "./routes/schema.js";

dotenv.config();

const app = express();
app.use(cors());

// 10mb so a buffering PLC/gateway sending a large batch isn't rejected.
// `verify` captures the raw bytes so we can quarantine bodies that fail to parse.
app.use(
  express.json({
    limit: "10mb",
    verify: (req, _res, buf) => {
      req.rawBody = buf && buf.length ? buf.toString("utf8") : "";
    },
  })
);

// Protect ingest from abuse without throttling legit PLC bursts too hard
const ingestLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 600, // 600 payloads/min/IP
  standardHeaders: true,
  legacyHeaders: false,
});

app.get("/", (req, res) =>
  res.json({
    service: "EKC Cylinder Telemetry API",
    vendor: "ITSYBIZZ AI Private Limited",
    version: "v1",
    status: "ok",
  })
);
app.get("/health", (req, res) => res.json({ status: "ok", uptime: process.uptime() }));

app.use("/api/v1", ingestLimiter, ingestRoutes);
app.use("/api/v1", cylinderRoutes);
app.use("/api/v1", schemaRoutes);

app.use((req, res) => res.status(404).json({ success: false, error: "Route not found" }));

// Error handler: capture bodies we couldn't parse instead of dropping them.
// During discovery we'd rather store malformed bytes than lose what the PLC sent.
app.use((err, req, res, _next) => {
  if (err.type === "entity.parse.failed" || err instanceof SyntaxError) {
    Quarantine.create({
      raw: req.rawBody ?? "",
      reason: "json_parse_failed",
      path: req.originalUrl,
      meta: { ip: req.ip, contentType: req.header("content-type") || "", error: err.message },
    }).catch((e) => console.error("Quarantine write failed:", e.message));
    return res.status(400).json({ success: false, error: "Invalid JSON body (quarantined)" });
  }
  if (err.type === "entity.too.large") {
    return res.status(413).json({ success: false, error: "Payload too large" });
  }
  console.error("Unhandled error:", err);
  res.status(500).json({ success: false, error: "Internal server error" });
});

const PORT = process.env.PORT || 5000;
connectDB().then(() => {
  app.listen(PORT, () => console.log(`🚀 EKC API running on port ${PORT}`));
});
