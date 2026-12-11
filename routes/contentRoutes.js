import express from "express";
import { asyncHandler } from "../src/middleware/asyncHandler.js";

export function createContentRoutes({ learnController }) {
  const router = express.Router();
  router.get("/learn", asyncHandler(learnController.index));
  return router;
}
