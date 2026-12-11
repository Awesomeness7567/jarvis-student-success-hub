import { BUDGET_STATUS_OPTIONS, ROLE_OPTIONS, cleanText, parsePositiveInteger } from "../lib/validation.js";
import { createUserModel } from "../models/userModel.js";
import { createBudgetModel } from "../models/budgetModel.js";
import { createLessonModel } from "../models/lessonModel.js";

export function createAdminController({ pool, userModel, budgetModel, lessonModel }) {
  const users = userModel || createUserModel(pool);
  const budgets = budgetModel || createBudgetModel(pool);
  const lessons = lessonModel || createLessonModel(pool);
  return {
    index: async (req, res, next) => {
      try {
        const [userResult, budgetResult, lessonResult, recent] = await Promise.all([
          users.list(),
          budgets.listForAdmin(),
          lessons.listAll(),
          budgets.listRecentExpenses(),
        ]);
        res.render("admin/index", { title: "Admin Command Center", users: userResult.rows, budgets: budgetResult.rows, lessons: lessonResult.rows, recentExpenses: recent.rows, canManage: req.session.user.role === "admin", statusOptions: BUDGET_STATUS_OPTIONS });
      } catch (error) { next(error); }
    },

    updateRole: async (req, res, next) => {
      try {
        const role = ROLE_OPTIONS.includes(req.body.role) ? req.body.role : null;
        const userId = parsePositiveInteger(req.params.id);
        if (!role || !userId) return res.status(400).render("error", { title: "Invalid role", message: "Choose a valid user and role." });
        await users.updateRole(userId, role);
        res.redirect("/admin");
      } catch (error) { next(error); }
    },

    updateStatus: async (req, res, next) => {
      try {
        const status = BUDGET_STATUS_OPTIONS.includes(req.body.status) ? req.body.status : null;
        const budgetId = parsePositiveInteger(req.params.id);
        const note = cleanText(req.body.note, 300);
        if (!status || !budgetId) return res.status(400).render("error", { title: "Invalid budget status", message: "Choose a valid budget and workflow status." });
        await budgets.updateStatus({ id: budgetId, userId: req.session.user.id, status, note });
        res.redirect("/admin");
      } catch (error) { next(error); }
    },

    deleteUser: async (req, res, next) => {
      try {
        const userId = parsePositiveInteger(req.params.id);
        if (!userId || userId === req.session.user.id) {
          return res.status(400).render("error", { title: "Invalid account deletion", message: "You cannot delete the current admin account." });
        }
        await users.delete(userId);
        res.redirect("/admin");
      } catch (error) { next(error); }
    },
  };
}
