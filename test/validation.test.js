import test from "node:test";
import assert from "node:assert/strict";
import { BUDGET_STATUS_OPTIONS, ROLE_OPTIONS, cleanText, isValidDate, isValidEmail, parseMoney, parsePositiveInteger } from "../src/lib/validation.js";

test("cleans control characters and enforces a maximum length", () => {
  assert.equal(cleanText("  hello\u0000 world  ", 5), "hello");
});

test("validates email, dates, ids, and money", () => {
  assert.equal(isValidEmail("hero@example.com"), true);
  assert.equal(isValidEmail("not-an-email"), false);
  assert.equal(isValidDate("2026-12-10"), true);
  assert.equal(isValidDate("12/10/2026"), false);
  assert.equal(parsePositiveInteger("12"), 12);
  assert.equal(parsePositiveInteger("0"), null);
  assert.equal(parseMoney("12.345"), 12.35);
  assert.equal(parseMoney("0", { allowZero: false }), null);
});

test("defines all permitted roles and workflow statuses", () => {
  assert.deepEqual(ROLE_OPTIONS, ["hero", "advisor", "admin"]);
  assert.deepEqual(BUDGET_STATUS_OPTIONS, ["draft", "submitted", "in_review", "approved", "needs_revision", "archived"]);
});
