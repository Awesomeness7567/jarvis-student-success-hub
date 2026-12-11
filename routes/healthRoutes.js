import express from "express";
import { asyncHandler } from "../src/middleware/asyncHandler.js";

export function createHealthRoutes({ healthController }) {
  const router = express.Router();
  router.get("/health", healthController.status);
  router.get("/health/db", asyncHandler(healthController.database));
  return router;
}
