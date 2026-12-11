export function createLessonModel(pool) {
  return {
    listAll() {
      return pool.query("SELECT * FROM lessons ORDER BY lesson_key");
    },

    listActive() {
      return pool.query("SELECT lesson_key, concept, briefing, lesson, takeaway FROM lessons WHERE is_active = TRUE ORDER BY lesson_key");
    },

    create(values) {
      return pool.query(
        "INSERT INTO lessons (lesson_key, concept, briefing, lesson, hero_protocol, takeaway) VALUES ($1, $2, $3, $4, $5, $6)",
        values
      );
    },

    update(values) {
      return pool.query(
        "UPDATE lessons SET concept = $1, briefing = $2, lesson = $3, hero_protocol = $4, takeaway = $5, updated_at = CURRENT_TIMESTAMP WHERE lesson_key = $6",
        values
      );
    },

    archive(key) {
      return pool.query("UPDATE lessons SET is_active = FALSE, updated_at = CURRENT_TIMESTAMP WHERE lesson_key = $1", [key]);
    },
  };
}
