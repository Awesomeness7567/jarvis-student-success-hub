import { parsePositiveInteger } from "../lib/validation.js";

function invalidParam(res, message) {
  return res.status(400).render("error", {
    title: "Invalid request",
    message,
  });
}

export function validateNumericParam(name) {
  return (req, res, next) => {
    if (!parsePositiveInteger(req.params[name])) {
      return invalidParam(res, `That ${name} identifier is not valid.`);
    }
    next();
  };
}

export function validateLessonKey(req, res, next) {
  const key = String(req.params.key || "").trim().toLowerCase();
  if (!/^[a-z0-9-]+$/.test(key)) {
    return invalidParam(res, "That lesson identifier is not valid.");
  }
  req.params.key = key;
  next();
}
