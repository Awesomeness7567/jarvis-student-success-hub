import { cleanText, isValidEmail } from "../lib/validation.js";
import { createUserModel } from "../models/userModel.js";

export function createAuthController({ userModel, pool, bcrypt, regenerateSession }) {
  const users = userModel || createUserModel(pool);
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
        const user = await users.create(email, passwordHash);
        await regenerateSession(req);
        req.session.user = { ...user, role: "hero" };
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
        const user = await users.findByEmail(email);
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
