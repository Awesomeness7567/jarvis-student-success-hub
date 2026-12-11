const money = (value) => Number(value || 0);

const GROUP_NAMES = [
  "Daily living",
  "Entertainment",
  "Transportation",
  "Charity",
  "Subscriptions",
  "Savings",
  "Loans",
  "Misc",
];

const GROUP_MAP = {
  "Rent / utilities": "Daily living", "Phone plan": "Daily living", Groceries: "Daily living", "Personal supplies": "Daily living", Housing: "Daily living", "Phone and internet": "Daily living", Food: "Daily living",
  "Personal money": "Entertainment", "Dating fund": "Entertainment", "Games / books": "Entertainment", Hobbies: "Entertainment", Entertainment: "Entertainment", "Games/books": "Entertainment",
  "Auto insurance": "Transportation", Gas: "Transportation", "Travel expenses": "Transportation", "Vehicle payments": "Transportation", Transportation: "Transportation",
  Tithing: "Charity", "Fast offerings": "Charity", "Favorite charity": "Charity", Charity: "Charity",
  Music: "Subscriptions", "Streaming service": "Subscriptions", "Other subscriptions": "Subscriptions", Subscriptions: "Subscriptions",
  "Emergency fund": "Savings", "General savings": "Savings", "Recommended savings": "Savings", Savings: "Savings",
  "Student loans": "Loans", "Credit cards": "Loans", "Other loans": "Loans", "Health loans": "Loans", Loans: "Loans",
  Gifts: "Misc", "Bank fees": "Misc", Postage: "Misc", Other: "Misc", Misc: "Misc",
};

export function createBudgetModel(pool) {
  return {
    async getLatestSummary(userId) {
      const budgetResult = await pool.query(
        "SELECT * FROM budgets WHERE user_id = $1 ORDER BY budget_month DESC LIMIT 1",
        [userId]
      );
      if (!budgetResult.rows[0]) {
        return { exists: false, income: 0, expenses: 0, savings: 0, remaining: 0, categories: [] };
      }

      const budget = budgetResult.rows[0];
      const [categoryResult, actualResult, expenseResult, history] = await Promise.all([
        pool.query("SELECT * FROM budget_categories WHERE budget_id = $1 ORDER BY category_type, name", [budget.id]),
        pool.query("SELECT budget_category_id, SUM(amount) AS actual_amount FROM expenses WHERE budget_id = $1 GROUP BY budget_category_id", [budget.id]),
        pool.query("SELECT * FROM expenses WHERE budget_id = $1 AND user_id = $2 ORDER BY spent_at DESC, created_at DESC", [budget.id, userId]),
        pool.query("SELECT h.*, u.email AS changed_by_email FROM budget_status_history h LEFT JOIN users u ON u.id = h.changed_by WHERE h.budget_id = $1 ORDER BY h.created_at DESC", [budget.id]),
      ]);

      const actuals = Object.fromEntries(actualResult.rows.map((row) => [row.budget_category_id, money(row.actual_amount)]));
      const categories = categoryResult.rows.map((category) => ({
        ...category,
        actual_amount: actuals[category.id] || money(category.actual_amount),
      }));
      const sum = (predicate) => categories.filter(predicate).reduce((total, category) => total + money(category.planned_amount), 0);
      const income = sum((category) => category.category_type === "income");
      const expenses = sum((category) => ["fixed_expense", "flexible_expense"].includes(category.category_type));
      const savings = sum((category) => category.category_type === "savings");
      const fixed = sum((category) => category.category_type === "fixed_expense");
      const flexible = sum((category) => category.category_type === "flexible_expense");
      const groups = GROUP_NAMES.map((name) => ({
        name,
        amount: categories.filter((category) => GROUP_MAP[category.name] === name).reduce((total, category) => total + money(category.planned_amount), 0),
      })).filter((group) => group.amount > 0);

      return {
        exists: true,
        budget,
        categories,
        income,
        expenses,
        fixed,
        flexible,
        savings,
        groups,
        expensesLog: expenseResult.rows,
        actualTotal: categories.reduce((total, category) => total + money(category.actual_amount), 0),
        remaining: income - expenses - savings,
        essentialPercent: income ? Math.round((fixed / income) * 100) : 0,
        history: history.rows,
      };
    },

    getGoals(userId) {
      return pool.query("SELECT * FROM savings_goals WHERE user_id = $1 ORDER BY created_at DESC", [userId]);
    },

    async savePlan({ userId, draft }) {
      const client = await pool.connect();
      try {
        const month = `${draft.year || new Date().getFullYear()}-${String(draft.month || new Date().getMonth() + 1).padStart(2, "0")}-01`;
        const values = Object.fromEntries(Object.entries(draft).map(([key, value]) => [key, money(value)]));
        await client.query("BEGIN");
        const budgetResult = await client.query(
          "INSERT INTO budgets (user_id, budget_month) VALUES ($1, $2) ON CONFLICT (user_id, budget_month) DO UPDATE SET updated_at = CURRENT_TIMESTAMP RETURNING id",
          [userId, month]
        );
        const budgetId = budgetResult.rows[0].id;
        await client.query("UPDATE budgets SET status = 'draft', updated_at = CURRENT_TIMESTAMP WHERE id = $1", [budgetId]);
        await client.query("INSERT INTO budget_status_history (budget_id, changed_by, status, note) VALUES ($1, $2, 'draft', $3)", [budgetId, userId, "Budget plan generated or updated"]);
        await client.query("DELETE FROM budget_categories WHERE budget_id = $1", [budgetId]);

        const categories = [
          ["Income from work", "income", values.income], ["Financial aid", "income", values.financialAid], ["Transfer from savings", "income", values.transferSavings],
          ["Rent / utilities", "fixed_expense", values.rentUtilities], ["Phone plan", "fixed_expense", values.phone], ["Groceries", "fixed_expense", values.groceries], ["Personal supplies", "fixed_expense", values.personalSupplies],
          ["Personal money", "flexible_expense", values.personalMoney], ["Dating fund", "flexible_expense", values.datingFund], ["Games / books", "flexible_expense", values.gamesBooks], ["Hobbies", "flexible_expense", values.hobbies],
          ["Auto insurance", "fixed_expense", values.autoInsurance], ["Gas", "fixed_expense", values.gas], ["Travel expenses", "fixed_expense", values.travelExpenses], ["Vehicle payments", "fixed_expense", values.vehiclePayments],
          ["Tithing", "flexible_expense", values.tithing], ["Fast offerings", "flexible_expense", values.fastOfferings], ["Favorite charity", "flexible_expense", values.favoriteCharity],
          ["Music", "flexible_expense", values.music], ["Streaming service", "flexible_expense", values.streamingService], ["Other subscriptions", "flexible_expense", values.otherSubscriptions],
          ["Emergency fund", "savings", values.emergency], ["General savings", "savings", values.generalSavings],
          ["Student loans", "fixed_expense", values.studentLoans], ["Credit cards", "fixed_expense", values.creditCards], ["Other loans", "fixed_expense", values.otherLoans], ["Health loans", "fixed_expense", values.healthLoans],
          ["Gifts", "flexible_expense", values.gifts], ["Bank fees", "flexible_expense", values.bankFees], ["Postage", "flexible_expense", values.postage], ["Other", "flexible_expense", values.other],
        ];
        for (const [name, type, amount] of categories) {
          await client.query("INSERT INTO budget_categories (budget_id, name, category_type, planned_amount) VALUES ($1, $2, $3, $4)", [budgetId, name, type, money(amount)]);
        }
        if (draft.goalName && money(draft.goalTarget) > 0) {
          await client.query("DELETE FROM savings_goals WHERE user_id = $1", [userId]);
          await client.query("INSERT INTO savings_goals (user_id, name, target_amount) VALUES ($1, $2, $3)", [userId, draft.goalName.trim(), money(draft.goalTarget)]);
        }
        await client.query("COMMIT");
      } catch (error) {
        await client.query("ROLLBACK");
        throw error;
      } finally {
        client.release();
      }
    },

    async submitLatest(userId) {
      const result = await pool.query("SELECT id FROM budgets WHERE user_id = $1 ORDER BY budget_month DESC LIMIT 1", [userId]);
      if (!result.rows[0]) return false;
      const budgetId = result.rows[0].id;
      await pool.query("UPDATE budgets SET status = 'submitted', updated_at = CURRENT_TIMESTAMP WHERE id = $1 AND user_id = $2", [budgetId, userId]);
      await pool.query("INSERT INTO budget_status_history (budget_id, changed_by, status, note) VALUES ($1, $2, 'submitted', $3)", [budgetId, userId, "Student submitted budget for review"]);
      return true;
    },

    async createExpense({ userId, description, categoryId, amount, spentAt }) {
      const budgetResult = await pool.query("SELECT id FROM budgets WHERE user_id = $1 ORDER BY budget_month DESC LIMIT 1", [userId]);
      const budgetId = budgetResult.rows[0]?.id;
      const validCategory = budgetId ? await pool.query("SELECT id, name FROM budget_categories WHERE id = $1 AND budget_id = $2", [categoryId, budgetId]) : { rows: [] };
      return { budgetId, category: validCategory.rows[0] };
    },

    insertExpense({ userId, budgetId, categoryId, categoryName, description, amount, spentAt }) {
      return pool.query("INSERT INTO expenses (user_id, budget_id, budget_category_id, category_name, description, amount, spent_at) VALUES ($1, $2, $3, $4, $5, $6, $7)", [userId, budgetId, categoryId, categoryName, description, amount, spentAt]);
    },

    deleteExpense(id, userId) {
      return pool.query("DELETE FROM expenses WHERE id = $1 AND user_id = $2", [id, userId]);
    },

    updateExpense({ id, userId, description, amount }) {
      return pool.query("UPDATE expenses SET description = $1, amount = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $3 AND user_id = $4", [description, amount, id, userId]);
    },

    listForAdmin() {
      return pool.query("SELECT b.id, b.budget_month, b.status, b.updated_at, u.email FROM budgets b JOIN users u ON u.id = b.user_id ORDER BY b.updated_at DESC LIMIT 25");
    },

    updateStatus({ id, userId, status, note }) {
      return Promise.all([
        pool.query("UPDATE budgets SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2", [status, id]),
        pool.query("INSERT INTO budget_status_history (budget_id, changed_by, status, note) VALUES ($1, $2, $3, $4)", [id, userId, status, note || null]),
      ]);
    },

    listRecentExpenses() {
      return pool.query("SELECT e.*, u.email FROM expenses e JOIN users u ON u.id = e.user_id ORDER BY e.created_at DESC LIMIT 25");
    },
  };
}
