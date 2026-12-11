import test from "node:test";
import assert from "node:assert/strict";
import { createAdminController } from "../src/controllers/adminController.js";
import { createLessonController } from "../src/controllers/lessonController.js";

const response = () => ({
  statusCode: 200,
  body: null,
  redirectTarget: null,
  rendered: null,
  status(code) { this.statusCode = code; return this; },
  render(view, data) { this.rendered = { view, data }; return this; },
  redirect(target) { this.redirectTarget = target; return this; },
});

test("lesson controller validates and creates content", async () => {
  const queries = [];
  const controller = createLessonController({ pool: { query: async (...args) => { queries.push(args); return { rows: [] }; } } });
  const res = response();
  await controller.create({ body: { lessonKey: "credit-basics", concept: "Credit basics", briefing: "Briefing", lesson: "Lesson", heroProtocol: "Protocol", takeaway: "Takeaway" } }, res, assert.fail);
  assert.equal(res.redirectTarget, "/admin");
  assert.match(queries[0][0], /INSERT INTO lessons/);
});

test("lesson controller rejects malformed keys", async () => {
  const controller = createLessonController({ pool: { query: async () => { throw new Error("should not query"); } } });
  const res = response();
  await controller.create({ body: { lessonKey: "Bad Key", concept: "x", briefing: "x", lesson: "x", heroProtocol: "x", takeaway: "x" } }, res, assert.fail);
  assert.equal(res.statusCode, 200);
  assert.equal(res.rendered.view, "admin/lesson-form");
});

test("admin controller rejects invalid role and budget ids", async () => {
  const controller = createAdminController({ pool: { query: async () => { throw new Error("should not query"); } } });
  const roleResponse = response();
  await controller.updateRole({ body: { role: "owner" }, params: { id: "0" } }, roleResponse, assert.fail);
  assert.equal(roleResponse.statusCode, 400);
  const statusResponse = response();
  await controller.updateStatus({ body: { status: "not-a-status" }, params: { id: "bad" } }, statusResponse, assert.fail);
  assert.equal(statusResponse.statusCode, 400);
});

test("admin controller refuses to delete the current account", async () => {
  const controller = createAdminController({ pool: { query: async () => { throw new Error("should not query"); } } });
  const res = response();
  await controller.deleteUser({ params: { id: "7" }, session: { user: { id: 7 } } }, res, assert.fail);
  assert.equal(res.statusCode, 400);
});
