import express from "express";
import { requireRole } from "../src/middleware/auth.js";
import { validateLessonKey, validateNumericParam } from "../src/middleware/validateRequest.js";

export function createAdminRoutes({ adminController, lessonController }) {
  const router = express.Router();
  router.get("/admin", requireRole("admin", "advisor"), adminController.index);
  router.get("/admin/lessons/new", requireRole("admin"), lessonController.newForm);
  router.post("/admin/lessons", requireRole("admin"), lessonController.create);
  router.post("/admin/users/:id/role", requireRole("admin"), validateNumericParam("id"), adminController.updateRole);
  router.post("/admin/users/:id/delete", requireRole("admin"), validateNumericParam("id"), adminController.deleteUser);
  router.post("/admin/lessons/:key", requireRole("admin"), validateLessonKey, lessonController.update);
  router.post("/admin/lessons/:key/delete", requireRole("admin"), validateLessonKey, lessonController.archive);
  router.post("/admin/budgets/:id/status", requireRole("admin", "advisor"), validateNumericParam("id"), adminController.updateStatus);
  return router;
}
