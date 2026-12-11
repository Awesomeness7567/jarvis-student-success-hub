import express from "express";
import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";
import bcrypt from "bcrypt";
import session from "express-session";

import pool from "./database/pool.js";
import { initializeDatabase } from "./database/initialize.js";
import { createSessionStore } from "./database/sessionStore.js";
import homeRoutes from "./routes/index.js";
import { createAuthRoutes } from "./routes/authRoutes.js";
import { createBudgetRoutes } from "./routes/budgetRoutes.js";
import { createAdminRoutes } from "./routes/adminRoutes.js";
import { createContentRoutes } from "./routes/contentRoutes.js";
import { createHealthRoutes } from "./routes/healthRoutes.js";
import { csrfProtection } from "./src/middleware/csrf.js";
import { errorHandler, notFoundHandler } from "./src/middleware/errorHandler.js";
import { createAuthController } from "./src/controllers/authController.js";
import { createBudgetController } from "./src/controllers/budgetController.js";
import { createAdminController } from "./src/controllers/adminController.js";
import { createLessonController } from "./src/controllers/lessonController.js";
import { createLearnController } from "./src/controllers/learnController.js";
import { createHealthController } from "./src/controllers/healthController.js";
import { createUserModel } from "./src/models/userModel.js";
import { createBudgetModel } from "./src/models/budgetModel.js";
import { createLessonModel } from "./src/models/lessonModel.js";
import { createHealthModel } from "./src/models/healthModel.js";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = process.env.PORT || 3000;

if (process.env.NODE_ENV === "production" && !process.env.SESSION_SECRET) {
  throw new Error("SESSION_SECRET must be configured in production.");
}

const app = express();
const userModel = createUserModel(pool);
const budgetModel = createBudgetModel(pool);
const lessonModel = createLessonModel(pool);
const healthModel = createHealthModel(pool);

const regenerateSession = (req) => new Promise((resolve, reject) => {
  const csrfToken = req.session.csrfToken;
  req.session.regenerate((error) => {
    if (error) return reject(error);
    req.session.csrfToken = csrfToken;
    resolve();
  });
});

const authController = createAuthController({ userModel, bcrypt, regenerateSession });
const budgetController = createBudgetController({ budgetModel, lessonModel });
const adminController = createAdminController({ userModel, budgetModel, lessonModel });
const lessonController = createLessonController({ lessonModel });
const learnController = createLearnController({ lessonModel });
const healthController = createHealthController({ healthModel });

app.set("trust proxy", 1);
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "src", "views"));

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));
app.use(session({
  secret: process.env.SESSION_SECRET || "jarvis-development-secret",
  store: createSessionStore(pool),
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 1000 * 60 * 60 * 8,
  },
}));
app.use(csrfProtection);
app.use((req, res, next) => {
  res.locals.currentUser = req.session.user || null;
  next();
});

app.use("/", homeRoutes);
app.use(createAuthRoutes({ authController }));
app.use(createBudgetRoutes({ budgetController }));
app.use(createAdminRoutes({ adminController, lessonController }));
app.use(createContentRoutes({ learnController }));
app.use(createHealthRoutes({ healthController }));

app.use(notFoundHandler);
app.use(errorHandler);

initializeDatabase({ pool, bcrypt })
  .then(() => app.listen(PORT, () => console.log(`Server running on port ${PORT}`)))
  .catch((error) => {
    console.error("Database initialization failed", error);
    process.exitCode = 1;
  });
