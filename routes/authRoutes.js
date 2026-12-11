import express from "express";
import { loginRateLimit } from "../src/middleware/rateLimit.js";
import { requireAuth } from "../src/middleware/auth.js";

export function createAuthRoutes({ authController }) {
  const router = express.Router();
  router.get("/register", authController.registerForm);
  router.post("/register", authController.register);
  router.get("/login", authController.loginForm);
  router.post("/login", loginRateLimit, authController.login);
  router.post("/logout", requireAuth, authController.logout);
  return router;
}
