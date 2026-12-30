// CYCLOPS accounts that people create themselves ("Create an account" on the sign-in page).
// A new account is "pending" until an admin approves it; an admin can block, change the role, reset the password
// or delete it. Passwords are stored only as scrypt hashes. Accounts set in CYCLOPS_USERS (Render) are separate
// and always win. The whole table is also kept in memory so each request can check its session without a query.
import { randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCb);
export const ROLES = ['inspector', 'supervisor', 'admin'];
export const DEPTS = ['NDT', 'APVG', 'APL', 'APE', 'OTHER'];
const STATUSES = new Set(['pending', 'active', 'blocked']);
const RESERVED = new Set(['admin', 'root', 'system', 'local', 'cyclops', 'aqcs', 'support', 'test']);
const N = 16384, R = 8, P = 1, KEY = 32;

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scrypt(String(password), salt, KEY, { N, r: R, p: P });
  return `scrypt$${N}$${R}$${P}$${salt.toString('base64')}$${key.toString('base64')}`;
}

// Always does the same work, so the time taken does not show whether the account exists.
const DUMMY = 'scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=';
export async function verifyPassword(password, stored) {
  const parts = String(stored || DUMMY).split('$');
  const [kind, n, r, p, salt, hash] = parts.length === 6 ? parts : DUMMY.split('$');
  if (kind !== 'scrypt') return false;
  const expected = Buffer.from(hash, 'base64');
  const key = await scrypt(String(password), Buffer.from(salt, 'base64'), expected.length, { N: Number(n), r: Number(r), p: Number(p) });
  return Boolean(stored) && key.length === expected.length && timingSafeEqual(key, expected);
}

export function tempPassword() {
  const abc = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';
  return [...randomBytes(14)].map((b) => abc[b % abc.length]).join('');
}

const clean = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f<>]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

// Checks a sign-up form. Returns { error } or { value }.
export function checkSignup(input, taken) {
  const username = String(input && input.username || '').trim().toLowerCase();
  const password = String(input && input.password || '');
  const name = clean(input && input.name, 80);
  // the sign-up page does not ask for the department or qualifications: people can add them in "My account"
  const dept = input && input.dept ? (DEPTS.includes(input.dept) ? input.dept : null) : 'OTHER';
  const levels = clean(input && input.levels, 80);
  if (!/^[a-z0-9][a-z0-9._-]{2,31}$/.test(username)) return { error: 'username' };
  if (RESERVED.has(username) || taken(username)) return { error: 'taken' };
  if (password.length < 10 || password.length > 200) return { error: 'password' };
  if (password.toLowerCase().includes(username)) return { error: 'password-username' };
  if (name.length < 2) return { error: 'name' };
  if (!dept) return { error: 'dept' };
  return { value: { username, password, name, dept, levels } };
}

export function checkProfile(input) {
  const name = clean(input && input.name, 80);
  const dept = DEPTS.includes(input && input.dept) ? input.dept : null;
  if (name.length < 2 || !dept) return null;
  return { name, dept, levels: clean(input && input.levels, 80) };
}

const SCHEMA = `CREATE TABLE IF NOT EXISTS cyclops_accounts (
  username TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  dept TEXT NOT NULL,
  levels TEXT NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'inspector',
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  approved_by TEXT
)`;

const pub = (a) => ({ username: a.username, name: a.name, dept: a.dept, levels: a.levels, role: a.role, status: a.status, createdAt: a.createdAt, approvedBy: a.approvedBy || null });

// query: a function like pg's (text, params) => { rows }, or null for an in-memory store (tests, local trials).
export function accountStore(query = null) {
  const cache = new Map();
  const kind = query ? 'database' : 'memory';
  const fromRow = (r) => ({ username: r.username, name: r.name, dept: r.dept, levels: r.levels || '', hash: r.password_hash, role: ROLES.includes(r.role) ? r.role : 'inspector', status: STATUSES.has(r.status) ? r.status : 'pending', createdAt: new Date(r.created_at).toISOString(), approvedBy: r.approved_by || null });
  return {
    kind,
    async init() {
      if (!query) return;
      await query(SCHEMA);
      const { rows } = await query('SELECT * FROM cyclops_accounts');
      cache.clear();
      for (const r of rows) cache.set(r.username, fromRow(r));
    },
    get: (username) => cache.get(username) || null,
    has: (username) => cache.has(username),
    // password-only sign-in: every account whose password this is (each has its own salt, so all are checked)
    async withPassword(password) {
      const found = [];
      for (const a of [...cache.values()]) if (await verifyPassword(password, a.hash)) found.push(a);
      return found;
    },
    list: () => [...cache.values()].map(pub).sort((a, b) => (a.status === 'pending' ? 0 : 1) - (b.status === 'pending' ? 0 : 1) || a.username.localeCompare(b.username)),
    pendingCount: () => [...cache.values()].filter((a) => a.status === 'pending').length,
    async create({ username, password, name, dept, levels }) {
      const hash = await hashPassword(password);
      const a = { username, name, dept, levels, hash, role: 'inspector', status: 'pending', createdAt: new Date().toISOString(), approvedBy: null };
      if (query) {
        const { rows } = await query('INSERT INTO cyclops_accounts (username, name, dept, levels, password_hash) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (username) DO NOTHING RETURNING created_at', [username, name, dept, levels, hash]);
        if (!rows.length) throw Object.assign(new Error('taken'), { code: 'taken' });
        a.createdAt = new Date(rows[0].created_at).toISOString();
      } else if (cache.has(username)) throw Object.assign(new Error('taken'), { code: 'taken' });
      cache.set(username, a);
      return pub(a);
    },
    // fields: any of { name, dept, levels, role, status, hash, approvedBy }
    async update(username, fields) {
      const a = cache.get(username); if (!a) return null;
      const next = { ...a, ...fields };
      if (query) await query('UPDATE cyclops_accounts SET name = $2, dept = $3, levels = $4, role = $5, status = $6, password_hash = $7, approved_by = $8 WHERE username = $1', [username, next.name, next.dept, next.levels, next.role, next.status, next.hash, next.approvedBy]);
      cache.set(username, next);
      return pub(next);
    },
    async remove(username) {
      if (!cache.has(username)) return false;
      if (query) await query('DELETE FROM cyclops_accounts WHERE username = $1', [username]);
      cache.delete(username);
      return true;
    },
    pub
  };
}
