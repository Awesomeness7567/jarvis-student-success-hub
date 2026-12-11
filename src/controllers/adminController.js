import { BUDGET_STATUS_OPTIONS, ROLE_OPTIONS, cleanText, parsePositiveInteger } from "../lib/validation.js";

export function createAdminController({ pool }) {
  return {
    index: async (req, res, next) => {
      try {
        const [users, budgets, lessons, recent] = await Promise.all([
          pool.query("SELECT id, email, role, created_at FROM users ORDER BY created_at DESC"),
          pool.query("SELECT b.id, b.budget_month, b.status, b.updated_at, u.email FROM budgets b JOIN users u ON u.id = b.user_id ORDER BY b.updated_at DESC LIMIT 25"),
          pool.query("SELECT * FROM lessons ORDER BY lesson_key"),
          pool.query("SELECT e.*, u.email FROM expenses e JOIN users u ON u.id = e.user_id ORDER BY e.created_at DESC LIMIT 25"),
        ]);
        res.render("admin/index", { title: "Admin Command Center", users: users.rows, budgets: budgets.rows, lessons: lessons.rows, recentExpenses: recent.rows, canManage: req.session.user.role === "admin", statusOptions: BUDGET_STATUS_OPTIONS });
      } catch (error) { next(error); }
    },

    updateRole: async (req, res, next) => {
      try {
        const role = ROLE_OPTIONS.includes(req.body.role) ? req.body.role : null;
        const userId = parsePositiveInteger(req.params.id);
        if (!role || !userId) return res.status(400).render("error", { title: "Invalid role", message: "Choose a valid user and role." });
        await pool.query("UPDATE users SET role = $1 WHERE id = $2", [role, userId]);
        res.redirect("/admin");
      } catch (error) { next(error); }
    },

    updateStatus: async (req, res, next) => {
      try {
        const status = BUDGET_STATUS_OPTIONS.includes(req.body.status) ? req.body.status : null;
        const budgetId = parsePositiveInteger(req.params.id);
        const note = cleanText(req.body.note, 300);
        if (!status || !budgetId) return res.status(400).render("error", { title: "Invalid budget status", message: "Choose a valid budget and workflow status." });
        await pool.query("UPDATE budgets SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2", [status, budgetId]);
        await pool.query("INSERT INTO budget_status_history (budget_id, changed_by, status, note) VALUES ($1, $2, $3, $4)", [budgetId, req.session.user.id, status, note || null]);
        res.redirect("/admin");
      } catch (error) { next(error); }
    },

    deleteUser: async (req, res, next) => {
      try {
        const userId = parsePositiveInteger(req.params.id);
        if (!userId || userId === req.session.user.id) {
          return res.status(400).render("error", { title: "Invalid account deletion", message: "You cannot delete the current admin account." });
        }
        await pool.query("DELETE FROM users WHERE id = $1", [userId]);
        res.redirect("/admin");
      } catch (error) { next(error); }
    },
  };
}
