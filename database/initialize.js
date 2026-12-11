import { readFile } from "node:fs/promises";
import { cleanText, isValidEmail } from "../src/lib/validation.js";
import { WIZARD_PAGES } from "../src/config/budgetWizard.js";

export async function initializeDatabase({ pool, bcrypt }) {
  const schema = await readFile(new URL("./schema.sql", import.meta.url), "utf8");
  await pool.query(schema);

  for (const page of WIZARD_PAGES) {
    await pool.query(
      `INSERT INTO lessons (lesson_key, concept, briefing, lesson, hero_protocol, takeaway)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (lesson_key) DO NOTHING`,
      [page.key, page.concept, page.briefing, page.lesson, page.hero, page.takeaway]
    );
  }

  const adminEmail = cleanText(process.env.ADMIN_EMAIL, 255).toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || "";
  if (!isValidEmail(adminEmail) || adminPassword.length < 8) return;

  const passwordHash = await bcrypt.hash(adminPassword, 12);
  await pool.query(
    `INSERT INTO users (email, password_hash, role)
     VALUES ($1, $2, 'admin')
     ON CONFLICT (email) DO UPDATE
     SET password_hash = EXCLUDED.password_hash, role = 'admin'`,
    [adminEmail, passwordHash]
  );
}
