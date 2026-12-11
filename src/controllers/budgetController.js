import {
  FIELD_KEYS,
  FIELD_LABELS,
  WIZARD_PAGES,
} from "../config/budgetWizard.js";
import { cleanText, isValidDate, parseMoney, parsePositiveInteger } from "../lib/validation.js";

export function createBudgetController({ budgetModel, lessonModel }) {
  const getWizardPages = async () => {
    const result = await lessonModel.listActive();
    const lessonMap = Object.fromEntries(result.rows.map((lesson) => [lesson.lesson_key, {
      concept: lesson.concept,
      briefing: lesson.briefing,
      lesson: lesson.lesson,
      hero: lesson.hero_protocol,
      takeaway: lesson.takeaway,
    }]));
    return WIZARD_PAGES.map((page) => ({ ...page, ...(lessonMap[page.key] || {}) }));
  };

  const renderSetup = (res, { step, draft, page, pages, error = null }) => res.render("budget/setup", {
    title: "Build Your Budget",
    step,
    draft,
    page,
    pages,
    error,
  });

  return {
    dashboard: async (req, res) => {
      const budget = await budgetModel.getLatestSummary(req.session.user.id);
      const goals = await budgetModel.getGoals(req.session.user.id);
      res.render("dashboard", { title: "Command Center", budget, goals: goals.rows });
    },

    index: async (req, res) => {
      const goals = await budgetModel.getGoals(req.session.user.id);
      res.render("budget/index", {
        title: "My Budget",
        budget: await budgetModel.getLatestSummary(req.session.user.id),
        goals: goals.rows,
        message: null,
      });
    },

    setupForm: async (req, res) => {
      const step = Math.min(WIZARD_PAGES.length, Math.max(1, Number(req.query.step) || 1));
      const pages = await getWizardPages();
      renderSetup(res, {
        step,
        draft: req.session.budgetDraft || {},
        page: pages[step - 1],
        pages,
      });
    },

    saveStep: async (req, res, next) => {
      const step = Number(req.body.step) || 1;
      if (step < 1 || step > WIZARD_PAGES.length) {
        return res.status(400).render("error", { title: "Invalid budget step", message: "That budget step is not available." });
      }

      const pages = await getWizardPages();
      const currentPage = pages[step - 1];
      const draft = { ...(req.session.budgetDraft || {}) };
      const allowed = ["month", "year", ...FIELD_KEYS];

      for (const [key] of currentPage.fields) {
        const parsed = parseMoney(req.body[key], { required: true });
        if (parsed === null) {
          return renderSetup(res, {
            step,
            draft: { ...draft, ...req.body },
            page: currentPage,
            pages,
            error: `${FIELD_LABELS[key]} must be a valid non-negative amount.`,
          });
        }
        draft[key] = parsed;
      }

      for (const key of allowed) {
        if (req.body[key] !== undefined && !currentPage.fields.some(([field]) => field === key)) {
          draft[key] = key === "goalName" ? cleanText(req.body[key], 100) : req.body[key];
        }
      }

      if (step === 1) {
        const month = Number(req.body.month);
        const year = Number(req.body.year);
        if (!Number.isInteger(month) || month < 1 || month > 12 || !Number.isInteger(year) || year < 2000 || year > 2100) {
          return renderSetup(res, { step, draft: { ...draft, ...req.body }, page: currentPage, pages, error: "Choose a valid budget month and year." });
        }
        draft.month = month;
        draft.year = year;
      }

      if (req.body.goalTarget !== undefined && req.body.goalTarget !== "") {
        const target = parseMoney(req.body.goalTarget, { allowZero: false });
        if (target === null) {
          return renderSetup(res, { step, draft: { ...draft, ...req.body }, page: currentPage, pages, error: "The goal target must be greater than zero." });
        }
        draft.goalTarget = target;
      }

      req.session.budgetDraft = draft;
      if (step < WIZARD_PAGES.length) return res.redirect(`/budget/setup?step=${step + 1}`);

      try {
        await budgetModel.savePlan({ userId: req.session.user.id, draft });
        delete req.session.budgetDraft;
        res.redirect("/budget");
      } catch (error) {
        next(error);
      }
    },

    submit: async (req, res) => {
      const submitted = await budgetModel.submitLatest(req.session.user.id);
      res.redirect(submitted ? "/budget" : "/budget/setup");
    },

    createExpense: async (req, res) => {
      const description = cleanText(req.body.description, 160);
      const categoryId = parsePositiveInteger(req.body.categoryId);
      const amount = parseMoney(req.body.amount, { required: true, allowZero: false });
      const spentAt = isValidDate(req.body.spentAt) ? req.body.spentAt : null;
      const expense = await budgetModel.createExpense({ userId: req.session.user.id, description, categoryId, amount, spentAt });

      if (!expense.budgetId || !description || !categoryId || amount === null || !spentAt) {
        return res.status(400).render("error", { title: "Invalid expense", message: "Enter a category, description, valid date, and amount greater than zero." });
      }
      if (!expense.category) {
        return res.status(400).render("error", { title: "Invalid expense category", message: "Choose a category from this budget." });
      }

      await budgetModel.insertExpense({
        userId: req.session.user.id,
        budgetId: expense.budgetId,
        categoryId,
        categoryName: expense.category.name,
        description,
        amount,
        spentAt,
      });
      res.redirect("/budget");
    },

    deleteExpense: async (req, res) => {
      await budgetModel.deleteExpense(parsePositiveInteger(req.params.id), req.session.user.id);
      res.redirect("/budget");
    },

    editExpense: async (req, res) => {
      const description = cleanText(req.body.description, 160);
      const amount = parseMoney(req.body.amount, { required: true, allowZero: false });
      if (!description || amount === null) {
        return res.status(400).render("error", { title: "Invalid expense", message: "Enter a description and amount greater than zero." });
      }
      await budgetModel.updateExpense({ id: parsePositiveInteger(req.params.id), userId: req.session.user.id, description, amount });
      res.redirect("/budget");
    },
  };
}
