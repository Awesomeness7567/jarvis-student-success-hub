/**
 * Pass rejected promises from async route handlers to Express's
 * centralized error middleware.
 */
export function asyncHandler(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}
