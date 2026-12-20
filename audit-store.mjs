// CYCLOPS audit log in the database: sign-ins, account changes, live classes and assistant questions.
// On Render the server's disk is wiped at every restart, so a log kept in a file does not last there.
// query: a function like pg's (text, params) => { rows }. Entries older than `days` are removed.

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS cyclops_audit (
  id BIGSERIAL PRIMARY KEY,
  at TIMESTAMPTZ NOT NULL DEFAULT now(),
  event TEXT NOT NULL,
  username TEXT,
  details TEXT NOT NULL DEFAULT '{}'
)`,
  'CREATE INDEX IF NOT EXISTS cyclops_audit_at ON cyclops_audit (at)'
];
const DAY_MS = 24 * 60 * 60 * 1000;

export function auditStore(query, { days = 180, now = () => Date.now() } = {}) {
  const keepDays = Number.isFinite(Number(days)) && Number(days) >= 1 ? Number(days) : 180;
  let prunedAt = 0;
  async function prune() {
    prunedAt = now();
    await query('DELETE FROM cyclops_audit WHERE at < $1', [new Date(now() - keepDays * DAY_MS).toISOString()]);
  }
  return {
    async init() { for (const statement of SCHEMA) await query(statement); await prune(); },
    async add({ event, user, ...details }) {
      await query('INSERT INTO cyclops_audit (at, event, username, details) VALUES ($1, $2, $3, $4)', [new Date(now()).toISOString(), String(event || 'unknown'), user == null ? null : String(user), JSON.stringify(details)]);
      if (now() - prunedAt > DAY_MS) await prune();
    }
  };
}
