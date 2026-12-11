import { cleanText, isValidEmail } from "../lib/validation.js";

export function createAuthController({ pool, bcrypt, regenerateSession }) {
  return {
    registerForm: (req, res) => res.render("register", { title: "Create Your Hero Profile", error: null }),

    register: async (req, res, next) => {
      try {
        const email = cleanText(req.body.email, 255).toLowerCase();
        const password = String(req.body.password || "");
        const passwordConfirmation = String(req.body.passwordConfirmation || "");
        if (!isValidEmail(email) || password.length < 8 || password.length > 128 || password !== passwordConfirmation) {
          return res.render("register", { title: "Create Your Hero Profile", error: "Use an email and a password with at least 8 characters." });
        }
        const passwordHash = await bcrypt.hash(password, 12);
        const result = await pool.query("INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id, email", [email, passwordHash]);
        await regenerateSession(req);
        req.session.user = { ...result.rows[0], role: "hero" };
        res.redirect("/dashboard");
      } catch (error) {
        if (error.code === "23505") return res.render("register", { title: "Create Your Hero Profile", error: "That email is already registered." });
        next(error);
      }
    },

    loginForm: (req, res) => res.render("login", { title: "Log In", error: null }),

    login: async (req, res, next) => {
      try {
        const email = cleanText(req.body.email, 255).toLowerCase();
        const result = await pool.query("SELECT id, email, password_hash, role FROM users WHERE email = $1", [email]);
        const user = result.rows[0];
        const password = String(req.body.password || "");
        if (!user || !(await bcrypt.compare(password, user.password_hash))) {
          return res.render("login", { title: "Log In", error: "Email or password was not recognized." });
        }
        await regenerateSession(req);
        req.session.user = { id: user.id, email: user.email, role: user.role };
        res.redirect("/dashboard");
      } catch (error) { next(error); }
    },

    logout: (req, res) => req.session.destroy(() => res.redirect("/")),
  };
}
