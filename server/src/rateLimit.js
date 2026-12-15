/**
 * Creates a lightweight sliding-window IP rate limiter middleware.
 * Protects sensitive routes (like login/register) from brute-force requests.
 */
export function createRateLimiter({ windowMs = 60_000, maxRequests = 30 } = {}) {
  const hits = new Map();

  return function rateLimiter(req, res, next) {
    const now = Date.now();
    const key = req.ip || req.socket?.remoteAddress || 'unknown';
    const windowStart = now - windowMs;

    const recent = (hits.get(key) || []).filter((ts) => ts > windowStart);

    if (recent.length >= maxRequests) {
      const retryAfterSec = Math.ceil((recent[0] + windowMs - now) / 1000);
      res.setHeader('Retry-After', String(Math.max(1, retryAfterSec)));
      return res.status(429).json({
        error: 'Too many requests. Please wait a moment and try again.',
      });
    }

    recent.push(now);
    hits.set(key, recent);
    return next();
  };
}
