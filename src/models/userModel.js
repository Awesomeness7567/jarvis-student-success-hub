export function createUserModel(pool) {
  return {
    async create(email, passwordHash) {
      const result = await pool.query(
        "INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id, email",
        [email, passwordHash]
      );
      return result.rows[0];
    },

    async findByEmail(email) {
      const result = await pool.query(
        "SELECT id, email, password_hash, role FROM users WHERE email = $1",
        [email]
      );
      return result.rows[0];
    },

    list() {
      return pool.query("SELECT id, email, role, created_at FROM users ORDER BY created_at DESC");
    },

    updateRole(id, role) {
      return pool.query("UPDATE users SET role = $1 WHERE id = $2", [role, id]);
    },

    delete(id) {
      return pool.query("DELETE FROM users WHERE id = $1", [id]);
    },
  };
}
