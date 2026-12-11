import { cleanText } from "../lib/validation.js";
import { createLessonModel } from "../models/lessonModel.js";

export function createLessonController({ pool, lessonModel }) {
  const lessons = lessonModel || createLessonModel(pool);
  const renderForm = (res, error = null) => res.render("admin/lesson-form", { title: "Add Mission Briefing", error });

  return {
    newForm: (req, res) => renderForm(res),

    create: async (req, res, next) => {
      try {
        const lessonKey = cleanText(req.body.lessonKey, 50).toLowerCase();
        const values = [lessonKey, cleanText(req.body.concept, 150), cleanText(req.body.briefing, 1000), cleanText(req.body.lesson, 2000), cleanText(req.body.heroProtocol, 150), cleanText(req.body.takeaway, 300)];
        if (!/^[a-z0-9-]+$/.test(lessonKey) || values.slice(1).some((value) => !value)) {
          return renderForm(res, "Use a lowercase key with letters, numbers, or hyphens, and complete every field.");
        }
        await lessons.create(values);
        res.redirect("/admin");
      } catch (error) {
        if (error.code === "23505") return renderForm(res, "That lesson key already exists.");
        next(error);
      }
    },

    update: async (req, res, next) => {
      try {
        const values = [cleanText(req.body.concept, 150), cleanText(req.body.briefing, 1000), cleanText(req.body.lesson, 2000), cleanText(req.body.heroProtocol, 150), cleanText(req.body.takeaway, 300), cleanText(req.params.key, 50).toLowerCase()];
        if (values.slice(0, 5).some((value) => !value)) return res.status(400).render("error", { title: "Invalid lesson", message: "All lesson fields are required." });
        await lessons.update(values);
        res.redirect("/admin");
      } catch (error) { next(error); }
    },

    archive: async (req, res, next) => {
      try {
        const lessonKey = cleanText(req.params.key, 50).toLowerCase();
        if (!/^[a-z0-9-]+$/.test(lessonKey)) return res.status(400).render("error", { title: "Invalid lesson", message: "That lesson identifier is not valid." });
        await lessons.archive(lessonKey);
        res.redirect("/admin");
      } catch (error) { next(error); }
    },
  };
}
