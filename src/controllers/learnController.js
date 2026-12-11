export function createLearnController({ lessonModel }) {
  return {
    index: async (req, res) => {
      const result = await lessonModel.listActive();
      res.render("learn", { title: "Mission Briefings", lessons: result.rows });
    },
  };
}
