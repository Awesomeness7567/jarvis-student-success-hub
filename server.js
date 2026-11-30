// Imports
import express from "express";
import dotenv from "dotenv";
import path from "node:path";
import pool from "./database/pool.js";
import sampleCourses from "./src/data/sampleCourses.js";
import { fileURLToPath } from "node:url";
import bcrypt from "bcrypt";
import session from "express-session";

// Constants
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Configure environment variables
dotenv.config();

// Initialize Express app
const app = express();
const PORT = process.env.PORT || 3000;

// Set up view engine and middleware
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "src", "views"));

// Middleware
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static("public"));
app.use(session({
  secret: process.env.SESSION_SECRET || "jarvis-development-secret",
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, maxAge: 1000 * 60 * 60 * 8 },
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

async function initializeDatabase() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS budgets (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      budget_month DATE NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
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
  `);
}

// Routes
app.get("/", (req, res) => {
  res.render("home", {
    title: "Home",
  });
});

app.get("/register", (req, res) => res.render("register", { title: "Create Your Hero Profile", error: null }));

app.post("/register", async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password || password.length < 8) {
      return res.render("register", { title: "Create Your Hero Profile", error: "Use an email and a password with at least 8 characters." });
    }
    const passwordHash = await bcrypt.hash(password, 12);
    const result = await pool.query(
      "INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id, email",
      [email.trim().toLowerCase(), passwordHash]
    );
    req.session.user = result.rows[0];
    res.redirect("/dashboard");
  } catch (error) {
    if (error.code === "23505") return res.render("register", { title: "Create Your Hero Profile", error: "That email is already registered." });
    next(error);
  }
});

app.get("/login", (req, res) => res.render("login", { title: "Log In", error: null }));

app.post("/login", async (req, res, next) => {
  try {
    const result = await pool.query("SELECT id, email, password_hash FROM users WHERE email = $1", [req.body.email?.trim().toLowerCase()]);
    const user = result.rows[0];
    if (!user || !(await bcrypt.compare(req.body.password || "", user.password_hash))) {
      return res.render("login", { title: "Log In", error: "Email or password was not recognized." });
    }
    req.session.user = { id: user.id, email: user.email };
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
  const categories = categoryResult.rows;
  const income = categories.filter((c) => c.category_type === "income").reduce((sum, c) => sum + money(c.planned_amount), 0);
  const expenses = categories.filter((c) => ["fixed_expense", "flexible_expense"].includes(c.category_type)).reduce((sum, c) => sum + money(c.planned_amount), 0);
  const savings = categories.filter((c) => c.category_type === "savings").reduce((sum, c) => sum + money(c.planned_amount), 0);
  return { exists: true, budget, categories, income, expenses, savings, remaining: income - expenses - savings };
}

app.get("/budget", requireAuth, async (req, res, next) => {
  try { res.render("budget/index", { title: "My Budget", budget: await getBudgetSummary(req.session.user.id), message: null }); }
  catch (error) { next(error); }
});

app.get("/budget/setup", requireAuth, (req, res) => res.render("budget/setup", { title: "Budget Mission", error: null }));

app.post("/budget/setup", requireAuth, async (req, res, next) => {
  const client = await pool.connect();
  try {
    const month = `${req.body.year}-${String(req.body.month).padStart(2, "0")}-01`;
    await client.query("BEGIN");
    const budgetResult = await client.query(
      "INSERT INTO budgets (user_id, budget_month) VALUES ($1, $2) ON CONFLICT (user_id, budget_month) DO UPDATE SET updated_at = CURRENT_TIMESTAMP RETURNING id",
      [req.session.user.id, month]
    );
    const budgetId = budgetResult.rows[0].id;
    await client.query("DELETE FROM budget_categories WHERE budget_id = $1", [budgetId]);
    const categories = [
      ["Monthly income", "income", req.body.income],
      ["Housing", "fixed_expense", req.body.housing],
      ["Transportation", "fixed_expense", req.body.transportation],
      ["Phone and internet", "fixed_expense", req.body.phone],
      ["Groceries", "flexible_expense", req.body.groceries],
      ["Entertainment", "flexible_expense", req.body.entertainment],
      ["Emergency savings", "savings", req.body.savings],
    ];
    for (const [name, type, amount] of categories) {
      await client.query("INSERT INTO budget_categories (budget_id, name, category_type, planned_amount) VALUES ($1, $2, $3, $4)", [budgetId, name, type, money(amount)]);
    }
    await client.query("COMMIT");
    res.redirect("/budget");
  } catch (error) { await client.query("ROLLBACK"); next(error); }
  finally { client.release(); }
});

app.get("/learn", (req, res) => res.render("learn", { title: "Mission Briefings" }));

app.get("/health", (req, res) => {
  res.json({ ok: true, service: "jarvis-student-success-hub" });
});

app.get("/courses", (req, res) => {
  res.render("courses", {
    title: "Courses",
    courses: sampleCourses,
  });
});

app.get("/courses/:id", (req, res) => {
  const courseId = Number(req.params.id);

  const course = sampleCourses.find((course) => course.id === courseId);

  if (!course) {
    return res.status(404).send("Course not found.");
  }

  res.render("course-detail", {
    title: course.title,
    course,
  });
});

app.get("/plan", requireAuth, (req, res) => {
  const selectedCourseIds = req.session.selectedCourseIds || [];
  const planStatus = req.session.planStatus || "draft";
  const selectedCourses = sampleCourses.filter((course) =>
    selectedCourseIds.includes(course.id)
  );

  res.render("plan", {
    title: "My Class Plan",
    courses: selectedCourses,
    status: planStatus,
  });
});

app.post("/plan/add/:id", requireAuth, (req, res) => {
  const courseId = Number(req.params.id);

  const courseExists = sampleCourses.some(
    (course) => course.id === courseId
  );

  const selectedCourseIds = req.session.selectedCourseIds || [];
  if (courseExists && !selectedCourseIds.includes(courseId)) {
    req.session.selectedCourseIds = [...selectedCourseIds, courseId];
  }

  res.redirect("/plan");
});

app.post("/plan/remove/:id", requireAuth, (req, res) => {
  const courseId = Number(req.params.id);

  req.session.selectedCourseIds = (req.session.selectedCourseIds || []).filter(
    (id) => id !== courseId
  );

  res.redirect("/plan");
});

app.post("/plan/submit", requireAuth, (req, res) => {
  if ((req.session.selectedCourseIds || []).length === 0) {
    return res.redirect("/plan");
  }

  req.session.planStatus = "submitted";

  res.redirect("/plan");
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
