export function getHomePage(req, res) {
  const missionModules = [
    {
      id: "01",
      code: "RESOURCE SCAN",
      description: "Map your monthly income, financial aid, and scholarships.",
      route: "/budget/setup?step=1",
    },
    {
      id: "02",
      code: "SHIELD PROTOCOL",
      description: "Build your emergency defense and set a savings target.",
      route: "/budget/setup?step=7",
    },
    {
      id: "03",
      code: "MISSION BRIEFINGS",
      description: "Run tactical financial simulations and master key money rules.",
      route: "/learn",
    },
  ];

  res.render("home", {
    title: "Mission: Financial Independence | JARVIS HUD",
    user: req.session?.user || null,
    modules: missionModules,
  });
}

export default { getHomePage };
