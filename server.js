// Imports
import express from "express";
import dotenv from "dotenv";
import path from "node:path";
import pool from "./database/pool.js";
import { fileURLToPath } from "node:url";
import bcrypt from "bcrypt";
import session from "express-session";
import homeRoutes from "./routes/index.js";

// Constants
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Configure environment variables
dotenv.config();

// Initialize Express app
const app = express();
const PORT = process.env.PORT || 3000;
app.set("trust proxy", 1);

// Set up view engine and middleware
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "src", "views"));

// Middleware
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static("public"));
class PgSessionStore extends session.Store {
  async get(sid, callback) { try { const result = await pool.query("SELECT sess FROM user_sessions WHERE sid = $1 AND expire > NOW()", [sid]); callback(null, result.rows[0]?.sess || null); } catch (error) { callback(error); } }
  async set(sid, sess, callback) { try { const expire = new Date(Date.now() + (sess.cookie?.maxAge || 28_800_000)); await pool.query("INSERT INTO user_sessions (sid, sess, expire) VALUES ($1, $2, $3) ON CONFLICT (sid) DO UPDATE SET sess = EXCLUDED.sess, expire = EXCLUDED.expire", [sid, sess, expire]); callback?.(null); } catch (error) { callback?.(error); } }
  async destroy(sid, callback) { try { await pool.query("DELETE FROM user_sessions WHERE sid = $1", [sid]); callback?.(null); } catch (error) { callback?.(error); } }
  async touch(sid, sess, callback) { return this.set(sid, sess, callback); }
}

app.use(session({
  secret: process.env.SESSION_SECRET || "jarvis-development-secret",
  store: new PgSessionStore(),
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", maxAge: 1000 * 60 * 60 * 8 },
}));

app.use((req, res, next) => {
  res.locals.currentUser = req.session.user || null;
  next();
});

const requireAuth = (req, res, next) => {
  if (!req.session.user) return res.redirect("/login");
  next();
};

const money = (value) => Number(value || 0);
const cleanText = (value, max = 160) => String(value || "").replace(/[\u0000-\u001F\u007F]/g, "").trim().slice(0, max);
const isValidEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim().toLowerCase());
const parseMoney = (value, { required = false, allowZero = true } = {}) => {
  if (value === "" || value === undefined || value === null) return required ? null : 0;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0 || (!allowZero && parsed === 0) || parsed > 99999999) return null;
  return Math.round(parsed * 100) / 100;
};
const requireRole = (...roles) => (req, res, next) => {
  if (!req.session.user) return res.redirect("/login");
  if (!roles.includes(req.session.user.role)) return res.status(403).render("error", { title: "Access denied", message: "You do not have permission to access this mission." });
  next();
};

const WIZARD_PAGES = [
  { number: 1, key: "earnings", label: "Earnings", kicker: "01 / EARNINGS", title: "Map your incoming funds.", intro: "Start with the money you can reliably use this month.", lesson: "Use take-home amounts when you can. Financial aid and savings transfers count as available resources for this plan.", fields: [
    ["income", "Income from work"], ["financialAid", "Financial aid"], ["transferSavings", "Transfer from savings"],
  ] },
  { number: 2, key: "dailyLiving", label: "Daily living", kicker: "02 / DAILY LIVING", title: "Protect the everyday essentials.", intro: "Plan the costs that keep your day-to-day life running.", lesson: "Essentials come first because they are harder to pause when a month gets tight.", fields: [
    ["rentUtilities", "Rent / utilities"], ["phone", "Phone plan"], ["groceries", "Groceries"], ["personalSupplies", "Personal supplies"],
  ] },
  { number: 3, key: "entertainment", label: "Entertainment", kicker: "03 / ENTERTAINMENT", title: "Make room for fun on purpose.", intro: "Give enjoyable spending a clear limit so it stays intentional.", lesson: "A named envelope makes it easier to enjoy your money without guessing what is still available.", fields: [
    ["personalMoney", "Personal money"], ["datingFund", "Dating fund"], ["gamesBooks", "Games / books"], ["hobbies", "Hobbies"],
  ] },
  { number: 4, key: "transportation", label: "Transportation", kicker: "04 / TRANSPORTATION", title: "Keep your movement funded.", intro: "Capture the recurring and day-to-day cost of getting where you need to go.", lesson: "Include both predictable bills and variable fuel or travel costs.", fields: [
    ["autoInsurance", "Auto insurance"], ["gas", "Gas"], ["travelExpenses", "Travel expenses"], ["vehiclePayments", "Vehicle payments"],
  ] },
  { number: 5, key: "charity", label: "Charity", kicker: "05 / CHARITY", title: "Fund what matters to you.", intro: "Choose the giving commitments you want your budget to protect.", lesson: "Giving works best when it is planned before the month starts, not added only if money is left over.", fields: [
    ["tithing", "Tithing"], ["fastOfferings", "Fast offerings"], ["favoriteCharity", "Favorite charity"],
  ] },
  { number: 6, key: "subscriptions", label: "Subscriptions", kicker: "06 / SUBSCRIPTIONS", title: "Audit the recurring taps.", intro: "List the services that quietly renew each month.", lesson: "Seeing small subscriptions together makes it easier to decide what still earns its place.", fields: [
    ["music", "Music"], ["streamingService", "Streaming service"], ["otherSubscriptions", "Other subscriptions"],
  ] },
  { number: 7, key: "savings", label: "Savings", kicker: "07 / SAVINGS", title: "Build your safety buffer.", intro: "Set aside money for the future before the month spends it for you.", lesson: "Even a small recurring amount gives unexpected expenses somewhere to land.", fields: [
    ["emergency", "Emergency fund"], ["generalSavings", "General savings"],
  ], extras: [["goalName", "Financial SMART goal (optional)", "text"], ["goalTarget", "Goal target amount (optional)", "number"]] },
  { number: 8, key: "loans", label: "Loans", kicker: "08 / LOANS", title: "Stay ahead of borrowed money.", intro: "Give every debt payment a visible place in your monthly plan.", lesson: "Minimum payments are the floor. Add extra only when the rest of the mission is covered.", fields: [
    ["studentLoans", "Student loans"], ["creditCards", "Credit cards"], ["otherLoans", "Other loans"], ["healthLoans", "Health loans"],
  ] },
  { number: 9, key: "misc", label: "Misc", kicker: "09 / MISC", title: "Catch the small surprises.", intro: "Plan for the irregular costs that still show up.", lesson: "A misc envelope keeps one-off costs from stealing from rent, food, or savings.", fields: [
    ["gifts", "Gifts"], ["bankFees", "Bank fees"], ["postage", "Postage"], ["other", "Other"],
  ] },
];

const FIELD_LABELS = Object.fromEntries(WIZARD_PAGES.flatMap((page) => [...page.fields, ...(page.extras || [])].map(([key, label]) => [key, label])));
const fieldKeys = WIZARD_PAGES.flatMap((page) => [...page.fields, ...(page.extras || [])].map(([key]) => key));
const PAGE_EDUCATION = {
  earnings: { concept: "Net vs. gross income", hero: "Iron Man // planning and technology", briefing: "Welcome, recruit. Before we build defenses, scan the money that actually reaches your bank account.", lesson: "Budget with take-home pay after taxes and fees—not your gross hourly wage. Treat a financial-aid refund or scholarship as money that must last through the term, not as instant spending money. Divide it across the months it needs to cover.", takeaway: "Use reliable take-home income and give one-time money a mission." },
  dailyLiving: { concept: "Fixed vs. variable needs", hero: "Captain America // consistency and discipline", briefing: "Base operational expenses take priority. Rent, utilities, and phone plans form your perimeter defense.", lesson: "A fixed bill like rent usually stays the same, while a controllable need like groceries can flex. Try to keep essential living costs near or below 50% of your monthly income so there is room for goals, surprises, and growth.", takeaway: "Protect your essentials without letting them consume the whole paycheck." },
  entertainment: { concept: "Opportunity cost", hero: "Spider-Man // balancing responsibilities", briefing: "Even heroes require downtime—but every dollar spent on recreation changes your trajectory elsewhere.", lesson: "Opportunity cost means choosing one use for money means giving up another. A $40 dinner out could have funded a textbook, a tank of gas, or part of an emergency fund. Budgeting fun on purpose lets you enjoy it without dropping the rest of the mission.", takeaway: "Wants are allowed; give them a limit and understand the trade-off." },
  transportation: { concept: "Sinking funds and true cost of ownership", hero: "Black Panther // long-term strategy", briefing: "Fueling your transit grid requires precision. Anticipate the costs before you hit the road.", lesson: "A car costs more than gas: insurance, oil changes, repairs, registration, parking, and tolls all count. A sinking fund sets aside a little each month so a predictable future expense does not become a crisis.", takeaway: "Plan for the full cost of getting where you need to go." },
  charity: { concept: "Prioritizing values", hero: "Thor // strength and honor", briefing: "Generosity is a core pillar of personal discipline. Make space for the causes you want to support.", lesson: "When giving is a structured monthly goal, you can practice generosity intentionally instead of relying on impulse or whatever happens to be left. Your budget should reflect your values while still protecting essentials and obligations.", takeaway: "Give deliberately, sustainably, and in a way that matches your values." },
  subscriptions: { concept: "Subscription creep", hero: "Iron Man // diagnostic scan", briefing: "Warning: small recurring digital drains detected. Unmonitored memberships can siphon funds silently.", lesson: "Five services costing $5–$15 each can quietly become hundreds of dollars per year. Review subscriptions every semester, cancel what you do not use, and make sure recurring charges still support your current goals.", takeaway: "Small monthly leaks deserve a regular diagnostic scan." },
  savings: { concept: "Pay yourself first", hero: "Hulk // handling emergencies", briefing: "Initiating Shield Protocol. Building an emergency defense protects your mission from unexpected disruptions.", lesson: "Do not wait to save whatever is left at the end of the month. Treat savings like a bill owed to your future self and automate it when possible. Start with a small buffer, then build toward a larger emergency fund or a named goal.", takeaway: "Schedule savings before flexible spending claims the money." },
  loans: { concept: "Compound interest and debt management", hero: "Captain America // defending the perimeter", briefing: "Managing future liabilities is critical. Track minimums closely so interest does not control the mission.", lesson: "Credit-card interest can make yesterday's purchase more expensive every month. Minimum payments keep an account current, but paying extra toward high-interest debt can protect more of your future income. Never skip essentials to make an aggressive payment plan.", takeaway: "Know the minimum, understand the interest, and pay strategically." },
  misc: { concept: "Zero-based budgeting and flexibility", hero: "Avengers Assemble // one unified plan", briefing: "Final calibration sequence. Every dollar needs a distinct mission objective.", lesson: "Zero-based budgeting means income minus expenses and savings equals zero—not that your bank account is empty, but that every dollar has a job. Assign a buffer for small surprises, then adjust when real life changes the plan.", takeaway: "Give every dollar a job, including the dollars reserved for surprises." },
};
WIZARD_PAGES.forEach((page) => Object.assign(page, PAGE_EDUCATION[page.key]));

async function initializeDatabase() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      email VARCHAR(255) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      role VARCHAR(20) NOT NULL DEFAULT 'hero',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      CHECK (role IN ('hero', 'advisor', 'admin'))
    );
    CREATE TABLE IF NOT EXISTS budgets (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      budget_month DATE NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      status VARCHAR(30) NOT NULL DEFAULT 'draft',
      UNIQUE (user_id, budget_month)
    );
    CREATE TABLE IF NOT EXISTS budget_categories (
      id SERIAL PRIMARY KEY,
      budget_id INTEGER NOT NULL REFERENCES budgets(id) ON DELETE CASCADE,
      name VARCHAR(100) NOT NULL,
      category_type VARCHAR(30) NOT NULL,
      planned_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
      actual_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
      CHECK (category_type IN ('income', 'fixed_expense', 'flexible_expense', 'savings')),
      CHECK (planned_amount >= 0), CHECK (actual_amount >= 0)
    );
    CREATE TABLE IF NOT EXISTS savings_goals (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name VARCHAR(100) NOT NULL,
      target_amount NUMERIC(10,2) NOT NULL,
      current_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
      target_date DATE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      CHECK (target_amount > 0), CHECK (current_amount >= 0)
    );
    CREATE TABLE IF NOT EXISTS user_sessions (
      sid VARCHAR(255) PRIMARY KEY,
      sess JSONB NOT NULL,
      expire TIMESTAMP NOT NULL
    );
    CREATE TABLE IF NOT EXISTS lessons (
      id SERIAL PRIMARY KEY,
      lesson_key VARCHAR(50) NOT NULL UNIQUE,
      concept VARCHAR(150) NOT NULL,
      briefing TEXT NOT NULL,
      lesson TEXT NOT NULL,
      hero_protocol VARCHAR(150) NOT NULL,
      takeaway TEXT NOT NULL,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS expenses (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      budget_id INTEGER NOT NULL REFERENCES budgets(id) ON DELETE CASCADE,
      category_name VARCHAR(100) NOT NULL,
      description VARCHAR(160) NOT NULL,
      amount NUMERIC(10,2) NOT NULL,
      spent_at DATE NOT NULL DEFAULT CURRENT_DATE,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      CHECK (amount > 0)
    );
    CREATE TABLE IF NOT EXISTS budget_status_history (
      id SERIAL PRIMARY KEY,
      budget_id INTEGER NOT NULL REFERENCES budgets(id) ON DELETE CASCADE,
      changed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
      status VARCHAR(30) NOT NULL,
      note VARCHAR(300),
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      CHECK (status IN ('draft', 'submitted', 'in_review', 'approved', 'needs_revision', 'archived'))
    );
    ALTER TABLE budgets ADD COLUMN IF NOT EXISTS status VARCHAR(30) NOT NULL DEFAULT 'draft';
    DO $$ BEGIN
      ALTER TABLE budgets ADD CONSTRAINT budgets_status_check CHECK (status IN ('draft', 'submitted', 'in_review', 'approved', 'needs_revision', 'archived'));
    EXCEPTION WHEN duplicate_object THEN NULL;
    END $$;
  `);
  for (const page of WIZARD_PAGES) {
    await pool.query(
      `INSERT INTO lessons (lesson_key, concept, briefing, lesson, hero_protocol, takeaway)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (lesson_key) DO NOTHING`,
      [page.key, page.concept, page.briefing, page.lesson, page.hero, page.takeaway]
    );
  }
  if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    const adminEmail = cleanText(process.env.ADMIN_EMAIL, 255).toLowerCase();
    if (isValidEmail(adminEmail) && process.env.ADMIN_PASSWORD.length >= 8) {
      const passwordHash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 12);
      await pool.query("INSERT INTO users (email, password_hash, role) VALUES ($1, $2, 'admin') ON CONFLICT (email) DO UPDATE SET role = 'admin'", [adminEmail, passwordHash]);
    }
  }
}

// Routes
app.use("/", homeRoutes);

app.get("/register", (req, res) => res.render("register", { title: "Create Your Hero Profile", error: null }));

app.post("/register", async (req, res, next) => {
  try {
    const email = cleanText(req.body.email, 255).toLowerCase();
    const password = String(req.body.password || "");
    if (!isValidEmail(email) || password.length < 8 || password.length > 128) {
      return res.render("register", { title: "Create Your Hero Profile", error: "Use an email and a password with at least 8 characters." });
    }
    const passwordHash = await bcrypt.hash(password, 12);
    const result = await pool.query(
      "INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id, email",
      [email, passwordHash]
    );
    req.session.user = { ...result.rows[0], role: "hero" };
    res.redirect("/dashboard");
  } catch (error) {
    if (error.code === "23505") return res.render("register", { title: "Create Your Hero Profile", error: "That email is already registered." });
    next(error);
  }
});

app.get("/login", (req, res) => res.render("login", { title: "Log In", error: null }));

app.post("/login", async (req, res, next) => {
  try {
    const email = cleanText(req.body.email, 255).toLowerCase();
    const result = await pool.query("SELECT id, email, password_hash, role FROM users WHERE email = $1", [email]);
    const user = result.rows[0];
    if (!user || !(await bcrypt.compare(req.body.password || "", user.password_hash))) {
      return res.render("login", { title: "Log In", error: "Email or password was not recognized." });
    }
    req.session.user = { id: user.id, email: user.email, role: user.role };
    res.redirect("/dashboard");
  } catch (error) { next(error); }
});

app.post("/logout", (req, res) => req.session.destroy(() => res.redirect("/")));

app.get("/dashboard", requireAuth, async (req, res, next) => {
  try {
    const budget = await getBudgetSummary(req.session.user.id);
    const goals = await pool.query("SELECT * FROM savings_goals WHERE user_id = $1 ORDER BY created_at DESC", [req.session.user.id]);
    res.render("dashboard", { title: "Command Center", budget, goals: goals.rows });
  } catch (error) { next(error); }
});

async function getBudgetSummary(userId) {
  const budgetResult = await pool.query("SELECT * FROM budgets WHERE user_id = $1 ORDER BY budget_month DESC LIMIT 1", [userId]);
  if (!budgetResult.rows[0]) return { exists: false, income: 0, expenses: 0, savings: 0, remaining: 0, categories: [] };
  const budget = budgetResult.rows[0];
  const categoryResult = await pool.query("SELECT * FROM budget_categories WHERE budget_id = $1 ORDER BY category_type, name", [budget.id]);
  const actualResult = await pool.query("SELECT category_name, SUM(amount) AS actual_amount FROM expenses WHERE budget_id = $1 GROUP BY category_name", [budget.id]);
  const expenseResult = await pool.query("SELECT * FROM expenses WHERE budget_id = $1 AND user_id = $2 ORDER BY spent_at DESC, created_at DESC", [budget.id, userId]);
  const actuals = Object.fromEntries(actualResult.rows.map((row) => [row.category_name, money(row.actual_amount)]));
  const categories = categoryResult.rows.map((category) => ({ ...category, actual_amount: actuals[category.name] || money(category.actual_amount) }));
  const income = categories.filter((c) => c.category_type === "income").reduce((sum, c) => sum + money(c.planned_amount), 0);
  const expenses = categories.filter((c) => ["fixed_expense", "flexible_expense"].includes(c.category_type)).reduce((sum, c) => sum + money(c.planned_amount), 0);
  const savings = categories.filter((c) => c.category_type === "savings").reduce((sum, c) => sum + money(c.planned_amount), 0);
  const fixed = categories.filter((c) => c.category_type === "fixed_expense").reduce((sum, c) => sum + money(c.planned_amount), 0);
  const flexible = categories.filter((c) => c.category_type === "flexible_expense").reduce((sum, c) => sum + money(c.planned_amount), 0);
  const groupNames = ["Daily living", "Entertainment", "Transportation", "Charity", "Subscriptions", "Savings", "Loans", "Misc"];
  const groupMap = {
    "Rent / utilities": "Daily living", "Phone plan": "Daily living", Groceries: "Daily living", "Personal supplies": "Daily living", Housing: "Daily living", "Phone and internet": "Daily living", Food: "Daily living",
    "Personal money": "Entertainment", "Dating fund": "Entertainment", "Games / books": "Entertainment", Hobbies: "Entertainment", Entertainment: "Entertainment", "Games/books": "Entertainment",
    "Auto insurance": "Transportation", Gas: "Transportation", "Travel expenses": "Transportation", "Vehicle payments": "Transportation", Transportation: "Transportation",
    Tithing: "Charity", "Fast offerings": "Charity", "Favorite charity": "Charity", Charity: "Charity",
    Music: "Subscriptions", "Streaming service": "Subscriptions", "Other subscriptions": "Subscriptions", Subscriptions: "Subscriptions",
    "Emergency fund": "Savings", "General savings": "Savings", "Recommended savings": "Savings", Savings: "Savings",
    "Student loans": "Loans", "Credit cards": "Loans", "Other loans": "Loans", "Health loans": "Loans", Loans: "Loans",
    Gifts: "Misc", "Bank fees": "Misc", Postage: "Misc", Other: "Misc", Misc: "Misc",
  };
  const groups = groupNames.map((name) => ({ name, amount: categories.filter((c) => groupMap[c.name] === name).reduce((sum, c) => sum + money(c.planned_amount), 0) })).filter((group) => group.amount > 0);
  const history = await pool.query("SELECT h.*, u.email AS changed_by_email FROM budget_status_history h LEFT JOIN users u ON u.id = h.changed_by WHERE h.budget_id = $1 ORDER BY h.created_at DESC", [budget.id]);
  const actualTotal = categories.reduce((sum, category) => sum + money(category.actual_amount), 0);
  return { exists: true, budget, categories, income, expenses, fixed, flexible, savings, groups, expensesLog: expenseResult.rows, actualTotal, remaining: income - expenses - savings, essentialPercent: income ? Math.round((fixed / income) * 100) : 0, history: history.rows };
}

async function getWizardPages() {
  const result = await pool.query("SELECT lesson_key, concept, briefing, lesson, hero_protocol, takeaway FROM lessons WHERE is_active = TRUE");
  const lessonMap = Object.fromEntries(result.rows.map((lesson) => [lesson.lesson_key, { concept: lesson.concept, briefing: lesson.briefing, lesson: lesson.lesson, hero: lesson.hero_protocol, takeaway: lesson.takeaway }]));
  return WIZARD_PAGES.map((page) => ({ ...page, ...(lessonMap[page.key] || {}) }));
}

app.get("/budget", requireAuth, async (req, res, next) => {
  try {
    const goals = await pool.query("SELECT * FROM savings_goals WHERE user_id = $1 ORDER BY created_at DESC", [req.session.user.id]);
    res.render("budget/index", { title: "My Budget", budget: await getBudgetSummary(req.session.user.id), goals: goals.rows, message: null });
  }
  catch (error) { next(error); }
});

app.get("/budget/setup", requireAuth, (req, res, next) => {
  const step = Math.min(WIZARD_PAGES.length, Math.max(1, Number(req.query.step) || 1));
  const draft = req.session.budgetDraft || {};
  getWizardPages().then((pages) => res.render("budget/setup", { title: "Build Your Budget", step, draft, page: pages[step - 1], pages, error: null })).catch(next);
});

app.post("/budget/setup", requireAuth, async (req, res, next) => {
  const step = Number(req.body.step) || 1;
  if (step < 1 || step > WIZARD_PAGES.length) return res.status(400).render("error", { title: "Invalid budget step", message: "That budget step is not available." });
  const pages = await getWizardPages();
  const currentPage = pages[step - 1];
  const draft = { ...(req.session.budgetDraft || {}) };
  const allowed = ["month", "year", ...fieldKeys];
  for (const [key] of currentPage.fields) {
    const parsed = parseMoney(req.body[key], { required: true });
    if (parsed === null) return res.status(400).render("budget/setup", { title: "Build Your Budget", step, draft: { ...draft, ...req.body }, page: currentPage, pages, error: `${FIELD_LABELS[key]} must be a valid non-negative amount.` });
    draft[key] = parsed;
  }
  for (const key of allowed) if (req.body[key] !== undefined && !currentPage.fields.some(([field]) => field === key)) draft[key] = key === "goalName" ? cleanText(req.body[key], 100) : req.body[key];
  if (step === 1) {
    const month = Number(req.body.month); const year = Number(req.body.year);
    if (!Number.isInteger(month) || month < 1 || month > 12 || !Number.isInteger(year) || year < 2000 || year > 2100) return res.status(400).render("budget/setup", { title: "Build Your Budget", step, draft: { ...draft, ...req.body }, page: currentPage, pages, error: "Choose a valid budget month and year." });
    draft.month = month; draft.year = year;
  }
  if (req.body.goalTarget !== undefined && req.body.goalTarget !== "") {
    const target = parseMoney(req.body.goalTarget, { allowZero: false });
    if (target === null) return res.status(400).render("budget/setup", { title: "Build Your Budget", step, draft: { ...draft, ...req.body }, page: currentPage, pages, error: "The goal target must be greater than zero." });
    draft.goalTarget = target;
  }
  req.session.budgetDraft = draft;
  if (step < WIZARD_PAGES.length) return res.redirect(`/budget/setup?step=${step + 1}`);
  const client = await pool.connect();
  try {
    const month = `${draft.year || new Date().getFullYear()}-${String(draft.month || new Date().getMonth() + 1).padStart(2, "0")}-01`;
    const values = Object.fromEntries(Object.entries(draft).map(([key, value]) => [key, money(value)]));
    await client.query("BEGIN");
    const budgetResult = await client.query(
      "INSERT INTO budgets (user_id, budget_month) VALUES ($1, $2) ON CONFLICT (user_id, budget_month) DO UPDATE SET updated_at = CURRENT_TIMESTAMP RETURNING id",
      [req.session.user.id, month]
    );
    const budgetId = budgetResult.rows[0].id;
    await client.query("UPDATE budgets SET status = 'draft', updated_at = CURRENT_TIMESTAMP WHERE id = $1", [budgetId]);
    await client.query("INSERT INTO budget_status_history (budget_id, changed_by, status, note) VALUES ($1, $2, 'draft', $3)", [budgetId, req.session.user.id, "Budget plan generated or updated"]);
    await client.query("DELETE FROM budget_categories WHERE budget_id = $1", [budgetId]);
    const categories = [
      ["Income from work", "income", values.income],
      ["Financial aid", "income", values.financialAid],
      ["Transfer from savings", "income", values.transferSavings],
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
      await client.query("DELETE FROM savings_goals WHERE user_id = $1", [req.session.user.id]);
      await client.query("INSERT INTO savings_goals (user_id, name, target_amount) VALUES ($1, $2, $3)", [req.session.user.id, draft.goalName.trim(), money(draft.goalTarget)]);
    }
    await client.query("COMMIT");
    delete req.session.budgetDraft;
    res.redirect("/budget");
  } catch (error) { await client.query("ROLLBACK"); next(error); }
  finally { client.release(); }
});

app.post("/budget/submit", requireAuth, async (req, res, next) => {
  try {
    const result = await pool.query("SELECT id FROM budgets WHERE user_id = $1 ORDER BY budget_month DESC LIMIT 1", [req.session.user.id]);
    if (!result.rows[0]) return res.redirect("/budget/setup");
    const budgetId = result.rows[0].id;
    await pool.query("UPDATE budgets SET status = 'submitted', updated_at = CURRENT_TIMESTAMP WHERE id = $1 AND user_id = $2", [budgetId, req.session.user.id]);
    await pool.query("INSERT INTO budget_status_history (budget_id, changed_by, status, note) VALUES ($1, $2, 'submitted', $3)", [budgetId, req.session.user.id, "Student submitted budget for review"]);
    res.redirect("/budget");
  } catch (error) { next(error); }
});

app.post("/budget/expenses", requireAuth, async (req, res, next) => {
  try {
    const budgetResult = await pool.query("SELECT id FROM budgets WHERE user_id = $1 ORDER BY budget_month DESC LIMIT 1", [req.session.user.id]);
    const budgetId = budgetResult.rows[0]?.id;
    const description = cleanText(req.body.description, 160);
    const categoryName = cleanText(req.body.categoryName, 100);
    const amount = parseMoney(req.body.amount, { required: true, allowZero: false });
    const spentAt = /^\d{4}-\d{2}-\d{2}$/.test(req.body.spentAt || "") ? req.body.spentAt : null;
    if (!budgetId || !description || !categoryName || amount === null || !spentAt) return res.status(400).render("error", { title: "Invalid expense", message: "Enter a category, description, valid date, and amount greater than zero." });
    const validCategory = await pool.query("SELECT 1 FROM budget_categories WHERE budget_id = $1 AND name = $2", [budgetId, categoryName]);
    if (!validCategory.rows[0]) return res.status(400).render("error", { title: "Invalid expense category", message: "Choose a category from this budget." });
    await pool.query("INSERT INTO expenses (user_id, budget_id, category_name, description, amount, spent_at) VALUES ($1, $2, $3, $4, $5, $6)", [req.session.user.id, budgetId, categoryName, description, amount, spentAt]);
    res.redirect("/budget");
  } catch (error) { next(error); }
});

app.post("/budget/expenses/:id/delete", requireAuth, async (req, res, next) => {
  try { await pool.query("DELETE FROM expenses WHERE id = $1 AND user_id = $2", [Number(req.params.id), req.session.user.id]); res.redirect("/budget"); } catch (error) { next(error); }
});

app.post("/budget/expenses/:id/edit", requireAuth, async (req, res, next) => {
  try {
    const description = cleanText(req.body.description, 160); const amount = parseMoney(req.body.amount, { required: true, allowZero: false });
    if (!description || amount === null) return res.status(400).render("error", { title: "Invalid expense", message: "Enter a description and amount greater than zero." });
    await pool.query("UPDATE expenses SET description = $1, amount = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $3 AND user_id = $4", [description, amount, Number(req.params.id), req.session.user.id]);
    res.redirect("/budget");
  } catch (error) { next(error); }
});

app.get("/admin", requireRole("admin", "advisor"), async (req, res, next) => {
  try {
    const [users, budgets, lessons, recent] = await Promise.all([
      pool.query("SELECT id, email, role, created_at FROM users ORDER BY created_at DESC"),
      pool.query("SELECT b.id, b.budget_month, b.status, b.updated_at, u.email FROM budgets b JOIN users u ON u.id = b.user_id ORDER BY b.updated_at DESC LIMIT 25"),
      pool.query("SELECT * FROM lessons ORDER BY lesson_key"),
      pool.query("SELECT e.*, u.email FROM expenses e JOIN users u ON u.id = e.user_id ORDER BY e.created_at DESC LIMIT 25"),
    ]);
    res.render("admin/index", { title: "Admin Command Center", users: users.rows, budgets: budgets.rows, lessons: lessons.rows, recentExpenses: recent.rows, canManage: req.session.user.role === "admin", statusOptions: ["draft", "submitted", "in_review", "approved", "needs_revision", "archived"] });
  } catch (error) { next(error); }
});

app.post("/admin/users/:id/role", requireRole("admin"), async (req, res, next) => {
  try {
    const role = ["hero", "advisor", "admin"].includes(req.body.role) ? req.body.role : null;
    if (!role) return res.status(400).render("error", { title: "Invalid role", message: "Choose a valid user role." });
    await pool.query("UPDATE users SET role = $1 WHERE id = $2", [role, Number(req.params.id)]);
    res.redirect("/admin");
  } catch (error) { next(error); }
});

app.post("/admin/lessons/:key", requireRole("admin"), async (req, res, next) => {
  try {
    const values = [cleanText(req.body.concept, 150), cleanText(req.body.briefing, 1000), cleanText(req.body.lesson, 2000), cleanText(req.body.heroProtocol, 150), cleanText(req.body.takeaway, 300), req.params.key];
    if (values.slice(0, 5).some((value) => !value)) return res.status(400).render("error", { title: "Invalid lesson", message: "All lesson fields are required." });
    await pool.query("UPDATE lessons SET concept = $1, briefing = $2, lesson = $3, hero_protocol = $4, takeaway = $5, updated_at = CURRENT_TIMESTAMP WHERE lesson_key = $6", values);
    res.redirect("/admin");
  } catch (error) { next(error); }
});

app.post("/admin/budgets/:id/status", requireRole("admin", "advisor"), async (req, res, next) => {
  try {
    const statusOptions = ["draft", "submitted", "in_review", "approved", "needs_revision", "archived"];
    const status = statusOptions.includes(req.body.status) ? req.body.status : null;
    const note = cleanText(req.body.note, 300);
    if (!status) return res.status(400).render("error", { title: "Invalid budget status", message: "Choose a valid workflow status." });
    await pool.query("UPDATE budgets SET status = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2", [status, Number(req.params.id)]);
    await pool.query("INSERT INTO budget_status_history (budget_id, changed_by, status, note) VALUES ($1, $2, $3, $4)", [Number(req.params.id), req.session.user.id, status, note || null]);
    res.redirect("/admin");
  } catch (error) { next(error); }
});

app.get("/learn", (req, res) => res.render("learn", { title: "Mission Briefings" }));

app.get("/health", (req, res) => {
  res.json({ ok: true, service: "jarvis-student-success-hub" });
});

app.get("/health/db", async (req, res, next) => {
  try {
    const result = await pool.query(
      "SELECT current_database(), NOW() AS current_time"
    );

    res.json({
      connected: true,
      database: result.rows[0].current_database,
      time: result.rows[0].current_time,
    });
  } catch (error) {
    next(error);
  }
});

// Error handler
app.use((error, req, res, next) => {
  console.error(error);

  res.status(500).json({
    error: "Database connection failed.",
  });
});

// Start the server
initializeDatabase()
  .then(() => app.listen(PORT, () => console.log(`Server running on port ${PORT}`)))
  .catch((error) => {
    console.error("Database initialization failed", error);
    process.exitCode = 1;
  });
