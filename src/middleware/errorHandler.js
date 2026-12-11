export function notFoundHandler(req, res) {
  res.status(404).render("error", {
    title: "Page not found",
    message: "That mission route does not exist.",
  });
}

export function errorHandler(error, req, res, next) {
  console.error(error);

  if (res.headersSent) return next(error);

  res.status(500).render("error", {
    title: "Mission error",
    message: "JARVIS could not complete that request. Please try again.",
  });
}
