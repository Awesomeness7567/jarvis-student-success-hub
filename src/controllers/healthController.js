import { createHealthModel } from "../models/healthModel.js";

export function createHealthController({ pool, healthModel }) {
  const health = healthModel || createHealthModel(pool);
  return {
    status: (req, res) => res.json({ ok: true, service: "jarvis-student-success-hub" }),
    database: async (req, res) => {
      await health.checkConnection();
      res.json({ connected: true });
    },
  };
}
