import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { neon } from '@neondatabase/serverless';

let schemaInitialized = false;

export function getDatabaseUrl() {
  return (
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    ''
  );
}

export function getGoogleClientId() {
  return (
    process.env.GOOGLE_CLIENT_ID ||
    process.env.VITE_GOOGLE_CLIENT_ID ||
    process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ||
    ''
  ).trim();
}

export function isLocalFileMode() {
  return !getDatabaseUrl() && !process.env.VERCEL;
}

function getSigningSecret() {
  return (
    process.env.AUTH_SECRET ||
    process.env.SECRET_KEY ||
    getDatabaseUrl() ||
    'nudgy-dev-hmac-secret-key'
  );
}

export async function getSql() {
  const url = getDatabaseUrl();
  if (!url) return null;
  const sql = neon(url);
  if (!schemaInitialized) {
    await sql`
      CREATE TABLE IF NOT EXISTS nudgy_users (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password_salt TEXT NOT NULL DEFAULT '',
        password_hash TEXT NOT NULL DEFAULT '',
        avatar_url TEXT,
        google_sub TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`
      ALTER TABLE nudgy_users ADD COLUMN IF NOT EXISTS avatar_url TEXT
    `;
    await sql`
      ALTER TABLE nudgy_users ADD COLUMN IF NOT EXISTS google_sub TEXT
    `;
    await sql`
      CREATE TABLE IF NOT EXISTS nudgy_workspaces (
        user_id TEXT PRIMARY KEY REFERENCES nudgy_users(id) ON DELETE CASCADE,
        data JSONB NOT NULL,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    schemaInitialized = true;
  }
  return sql;
}

// Local dev JSON file store (used only when running local Vite dev without Postgres)
const LOCAL_DB_PATH = path.resolve(process.cwd(), '.nudgy-local-db.json');

export function readLocalDb() {
  try {
    if (fs.existsSync(LOCAL_DB_PATH)) {
      return JSON.parse(fs.readFileSync(LOCAL_DB_PATH, 'utf8'));
    }
  } catch {
    // ignore corrupt dev file
  }
  return { users: {}, workspaces: {} };
}

export function writeLocalDb(db) {
  try {
    fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(db, null, 2), 'utf8');
  } catch {
    // ignore
  }
}

export function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

export function makeUserId(email) {
  const hash = crypto
    .createHash('sha256')
    .update(`nudgy-uid::${normalizeEmail(email)}`)
    .digest('hex')
    .slice(0, 16);
  return `usr_${hash}`;
}

export function createPasswordRecord(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return { salt, hash };
}

export function verifyPasswordRecord(password, salt, storedHash) {
  if (!salt || !storedHash) return false;
  const candidate = crypto.scryptSync(String(password), salt, 64);
  const storedBuf = Buffer.from(storedHash, 'hex');
  if (candidate.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(candidate, storedBuf);
}

export function signAuthToken(user) {
  const payload = {
    sub: user.id,
    email: user.email,
    name: user.name,
    exp: Date.now() + 30 * 24 * 60 * 60 * 1000, // 30 days
  };
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(body)
    .digest('base64url');
  return `${body}.${sig}`;
}

export function verifyAuthToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [body, sig] = token.split('.');
  const expected = crypto
    .createHmac('sha256', getSigningSecret())
    .update(body)
    .digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!parsed?.sub || (parsed.exp && Date.now() > parsed.exp)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string' && req.body.trim()) {
    return JSON.parse(req.body);
  }
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 2 * 1024 * 1024) {
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

export function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}
