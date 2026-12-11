export function createHealthModel(pool) {
  return {
    checkConnection() {
      return pool.query("SELECT 1");
    },
  };
}
