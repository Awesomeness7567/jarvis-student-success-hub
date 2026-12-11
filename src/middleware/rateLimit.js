const attempts = new Map();

export function loginRateLimit(req, res, next) {
  const key = `${req.ip}:${String(req.body?.email || "").trim().toLowerCase()}`;
  const now = Date.now();
  const recent = (attempts.get(key) || []).filter((timestamp) => now - timestamp < 15 * 60 * 1000);
  if (recent.length >= 10) {
    return res.status(429).render("login", { title: "Log In", error: "Too many login attempts. Try again in a few minutes." });
  }
  recent.push(now);
  attempts.set(key, recent);
  next();
}
