import express from "express";
import { asyncHandler } from "../src/middleware/asyncHandler.js";
import { requireAuth } from "../src/middleware/auth.js";
import { validateNumericParam } from "../src/middleware/validateRequest.js";

export function createBudgetRoutes({ budgetController }) {
  const router = express.Router();
  router.get("/dashboard", requireAuth, asyncHandler(budgetController.dashboard));
  router.get("/budget", requireAuth, asyncHandler(budgetController.index));
  router.get("/budget/setup", requireAuth, asyncHandler(budgetController.setupForm));
  router.post("/budget/setup", requireAuth, asyncHandler(budgetController.saveStep));
  router.post("/budget/submit", requireAuth, asyncHandler(budgetController.submit));
  router.post("/budget/expenses", requireAuth, asyncHandler(budgetController.createExpense));
  router.post("/budget/expenses/:id/delete", requireAuth, validateNumericParam("id"), asyncHandler(budgetController.deleteExpense));
  router.post("/budget/expenses/:id/edit", requireAuth, validateNumericParam("id"), asyncHandler(budgetController.editExpense));
  return router;
}
