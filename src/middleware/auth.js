/**
 * Simple API-key gate for the ingest endpoint.
 * EKC's PLC engineers send the key in the `x-api-key` header.
 */
export function apiKeyAuth(req, res, next) {
  const expected = process.env.INGEST_API_KEY;
  if (!expected) return next(); // no key configured -> open (dev only)

  const provided = req.header("x-api-key");
  if (provided !== expected) {
    return res.status(401).json({ success: false, error: "Invalid or missing API key" });
  }
  next();
}
