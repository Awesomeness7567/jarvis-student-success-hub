import session from "express-session";

export function createSessionStore(pool) {
  return new (class PgSessionStore extends session.Store {
    async get(sid, callback) {
      try {
        const result = await pool.query(
          "SELECT sess FROM user_sessions WHERE sid = $1 AND expire > NOW()",
          [sid]
        );
        callback(null, result.rows[0]?.sess || null);
      } catch (error) {
        callback(error);
      }
    }

    async set(sid, sess, callback) {
      try {
        const expire = new Date(Date.now() + (sess.cookie?.maxAge || 28_800_000));
        await pool.query(
          `INSERT INTO user_sessions (sid, sess, expire)
           VALUES ($1, $2, $3)
           ON CONFLICT (sid) DO UPDATE
           SET sess = EXCLUDED.sess, expire = EXCLUDED.expire`,
          [sid, sess, expire]
        );
        callback?.(null);
      } catch (error) {
        callback?.(error);
      }
    }

    async destroy(sid, callback) {
      try {
        await pool.query("DELETE FROM user_sessions WHERE sid = $1", [sid]);
        callback?.(null);
      } catch (error) {
        callback?.(error);
      }
    }

    async touch(sid, sess, callback) {
      return this.set(sid, sess, callback);
    }
  })();
}
