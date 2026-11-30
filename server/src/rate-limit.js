const TOO_MANY = 'Too many requests. Please try again in a few minutes.';

export function limiter({ windowMs, max }) {
  const hits = new Map();
  setInterval(() => {
    const now = Date.now();
    for (const [key, times] of hits) {
      const recent = times.filter((t) => now - t < windowMs);
      if (recent.length) hits.set(key, recent);
      else hits.delete(key);
    }
  }, Math.min(windowMs, 60 * 1000)).unref();

  return function allowed(key) {
    const now = Date.now();
    const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
    recent.push(now);
    hits.set(key, recent);
    return recent.length <= max;
  };
}

export function failureCounter({ windowMs, max }) {
  const fails = new Map();
  setInterval(() => {
    const now = Date.now();
    for (const [key, times] of fails) {
      const recent = times.filter((t) => now - t < windowMs);
      if (recent.length) fails.set(key, recent);
      else fails.delete(key);
    }
  }, Math.min(windowMs, 60 * 1000)).unref();
  const recent = (key) => (fails.get(key) ?? []).filter((t) => Date.now() - t < windowMs);
  return {
    blocked: (key) => recent(key).length >= max,
    fail: (key) => fails.set(key, [...recent(key), Date.now()]),
  };
}

export function rateLimit({ windowMs, max, message = TOO_MANY, key = (req) => req.ip }) {
  const allowed = limiter({ windowMs, max });
  return (req, res, next) => {
    if (allowed(key(req))) return next();
    res.set('Retry-After', String(Math.ceil(windowMs / 1000)));
    res.status(429).json({ error: message });
  };
}
