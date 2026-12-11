import crypto from "node:crypto";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export function csrfProtection(req, res, next) {
  if (!req.session.csrfToken) req.session.csrfToken = crypto.randomBytes(32).toString("hex");
  res.locals.csrfToken = req.session.csrfToken;

  if (SAFE_METHODS.has(req.method)) return next();
  const submittedToken = req.body?._csrf || req.get("x-csrf-token");
  if (!submittedToken || submittedToken !== req.session.csrfToken) {
    return res.status(403).render("error", {
      title: "Security check failed",
      message: "Refresh the page and try submitting the form again.",
    });
  }
  next();
}
