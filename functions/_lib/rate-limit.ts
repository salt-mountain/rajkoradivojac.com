// Simple per-IP fixed-window rate limiter backed by the rate_limits D1 table.
// Default: 5 requests / 10 minutes. Returns true if the request is allowed.

export async function checkRateLimit(
  db: D1Database,
  ip: string,
  bucket: string,
  limit = 5,
  windowMs = 10 * 60 * 1000,
): Promise<boolean> {
  const now = Date.now();
  const nowIso = new Date(now).toISOString();
  const cutoffIso = new Date(now - windowMs).toISOString();

  // Single statement avoids concurrent insert collisions.
  const row = await db
    .prepare(
      `INSERT INTO rate_limits (ip, bucket, count, window_start) VALUES (?1, ?2, 1, ?3)
       ON CONFLICT(ip, bucket) DO UPDATE SET
         count = CASE WHEN window_start < ?4 THEN 1 ELSE count + 1 END,
         window_start = CASE WHEN window_start < ?4 THEN ?3 ELSE window_start END
       RETURNING count`,
    )
    .bind(ip, bucket, nowIso, cutoffIso)
    .first<{ count: number }>();

  return (row?.count ?? 1) <= limit;
}
