import test from "node:test";
import assert from "node:assert/strict";
import { asyncHandler } from "../src/middleware/asyncHandler.js";
import { validateLessonKey, validateNumericParam } from "../src/middleware/validateRequest.js";

const response = () => ({
  statusCode: 200,
  rendered: null,
  status(code) { this.statusCode = code; return this; },
  render(view, data) { this.rendered = { view, data }; return this; },
});

test("asyncHandler forwards rejected route promises", async () => {
  const error = new Error("database unavailable");
  let forwarded;
  const handler = asyncHandler(async () => { throw error; });

  await handler({}, {}, (received) => { forwarded = received; });

  assert.equal(forwarded, error);
});

test("validateNumericParam rejects invalid route identifiers", () => {
  const res = response();
  let called = false;

  validateNumericParam("id")({ params: { id: "not-a-number" } }, res, () => { called = true; });

  assert.equal(called, false);
  assert.equal(res.statusCode, 400);
  assert.equal(res.rendered.view, "error");
});

test("validateLessonKey normalizes valid lesson keys", () => {
  const req = { params: { key: "  Credit-Basics " } };
  let called = false;

  validateLessonKey(req, response(), () => { called = true; });

  assert.equal(called, true);
  assert.equal(req.params.key, "credit-basics");
});
