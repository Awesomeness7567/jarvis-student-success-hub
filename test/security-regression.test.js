import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const server = fs.readFileSync(new URL("../server.js", import.meta.url), "utf8");
const databaseInitialization = fs.readFileSync(new URL("../database/initialize.js", import.meta.url), "utf8");
const applicationSource = `${server}\n${databaseInitialization}`;
const views = [
  "src/views/partials/header.ejs",
  "src/views/register.ejs",
  "src/views/login.ejs",
  "src/views/budget/setup.ejs",
  "src/views/budget/index.ejs",
  "src/views/admin/index.ejs",
  "src/views/admin/lesson-form.ejs",
];

test("server enables CSRF protection and production secret enforcement", () => {
  assert.match(applicationSource, /csrfProtection/);
  assert.match(applicationSource, /SESSION_SECRET must be configured in production/);
  assert.match(applicationSource, /req\.session\.regenerate/);
  assert.match(applicationSource, /password_hash = EXCLUDED\.password_hash/);
});

test("all server-rendered POST forms include a CSRF token", () => {
  for (const view of views) {
    const source = fs.readFileSync(new URL(`../${view}`, import.meta.url), "utf8");
    const formCount = (source.match(/method="POST"/g) || []).length;
    const tokenCount = (source.match(/name="_csrf"/g) || []).length;
    assert.ok(tokenCount >= formCount, `${view} has a POST form without a CSRF token`);
  }
});
