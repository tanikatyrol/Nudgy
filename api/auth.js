import {
  createPasswordRecord,
  getSql,
  isLocalFileMode,
  makeUserId,
  normalizeEmail,
  readJsonBody,
  readLocalDb,
  sendJson,
  signAuthToken,
  verifyAuthToken,
  verifyPasswordRecord,
  writeLocalDb,
} from './_db.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Method not allowed' });
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch {
    return sendJson(res, 400, { error: 'Invalid JSON request body' });
  }

  const sql = await getSql();
  const localMode = isLocalFileMode();

  if (!sql && !localMode) {
    return sendJson(res, 200, { cloudConfigured: false });
  }

  const { action } = body || {};

  try {
    if (action === 'register') {
      const cleanEmail = normalizeEmail(body.email);
      const cleanName =
        String(body.name || '').trim() || cleanEmail.split('@')[0] || 'My Account';
      const password = String(body.password || '');

      if (!cleanEmail || !cleanEmail.includes('@')) {
        return sendJson(res, 400, { error: 'Please enter a valid email address.' });
      }
      if (password.length < 6) {
        return sendJson(res, 400, { error: 'Password must be at least 6 characters.' });
      }

      const id = makeUserId(cleanEmail);
      const { salt, hash } = createPasswordRecord(password);
      const initialWorkspace = body.initialWorkspace || {};

      if (sql) {
        const existing = await sql`
          SELECT id FROM nudgy_users WHERE email = ${cleanEmail} LIMIT 1
        `;
        if (existing.length > 0) {
          return sendJson(res, 409, {
            error: 'An account with this email already exists. Please sign in instead.',
          });
        }

        await sql`
          INSERT INTO nudgy_users (id, name, email, password_salt, password_hash)
          VALUES (${id}, ${cleanName}, ${cleanEmail}, ${salt}, ${hash})
        `;

        await sql`
          INSERT INTO nudgy_workspaces (user_id, data, updated_at)
          VALUES (${id}, ${JSON.stringify(initialWorkspace)}::jsonb, NOW())
          ON CONFLICT (user_id) DO UPDATE
          SET data = EXCLUDED.data, updated_at = NOW()
        `;
      } else {
        const db = readLocalDb();
        if (db.users[cleanEmail]) {
          return sendJson(res, 409, {
            error: 'An account with this email already exists. Please sign in instead.',
          });
        }
        db.users[cleanEmail] = {
          id,
          name: cleanName,
          email: cleanEmail,
          salt,
          hash,
          createdAt: new Date().toISOString(),
        };
        db.workspaces[id] = {
          ...initialWorkspace,
          updatedAt: new Date().toISOString(),
        };
        writeLocalDb(db);
      }

      const user = { id, name: cleanName, email: cleanEmail };
      const token = signAuthToken(user);
      return sendJson(res, 200, {
        cloudConfigured: true,
        user,
        workspace: initialWorkspace,
        token,
      });
    }

    if (action === 'login') {
      const cleanEmail = normalizeEmail(body.email);
      const password = String(body.password || '');

      if (!cleanEmail || !password) {
        return sendJson(res, 400, { error: 'Please enter both your email and password.' });
      }

      if (sql) {
        const rows = await sql`
          SELECT id, name, email, password_salt, password_hash
          FROM nudgy_users
          WHERE email = ${cleanEmail}
          LIMIT 1
        `;
        if (rows.length === 0) {
          return sendJson(res, 401, {
            error: 'Invalid email or password. Please check your credentials or create an account.',
          });
        }
        const row = rows[0];
        if (!verifyPasswordRecord(password, row.password_salt, row.password_hash)) {
          return sendJson(res, 401, { error: 'Incorrect password. Please try again.' });
        }

        const wsRows = await sql`
          SELECT data, updated_at FROM nudgy_workspaces WHERE user_id = ${row.id} LIMIT 1
        `;
        const user = { id: row.id, name: row.name, email: row.email };
        const token = signAuthToken(user);
        return sendJson(res, 200, {
          cloudConfigured: true,
          user,
          workspace: wsRows[0]?.data || null,
          token,
        });
      } else {
        const db = readLocalDb();
        const found = db.users[cleanEmail];
        if (!found) {
          return sendJson(res, 401, {
            error: 'Invalid email or password. Please check your credentials or create an account.',
          });
        }
        if (!verifyPasswordRecord(password, found.salt, found.hash)) {
          return sendJson(res, 401, { error: 'Incorrect password. Please try again.' });
        }
        const user = { id: found.id, name: found.name, email: found.email };
        const token = signAuthToken(user);
        return sendJson(res, 200, {
          cloudConfigured: true,
          user,
          workspace: db.workspaces[found.id] || null,
          token,
        });
      }
    }

    if (action === 'profile') {
      const authHeader = req.headers.authorization || '';
      const rawToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
      const claims = verifyAuthToken(rawToken);
      if (!claims) {
        return sendJson(res, 401, { error: 'Unauthorized session' });
      }

      const nextName = String(body.name || '').trim() || claims.name;
      if (sql) {
        await sql`
          UPDATE nudgy_users SET name = ${nextName} WHERE id = ${claims.sub}
        `;
      } else {
        const db = readLocalDb();
        const rec = db.users[normalizeEmail(claims.email)];
        if (rec) {
          rec.name = nextName;
          writeLocalDb(db);
        }
      }
      const user = { id: claims.sub, name: nextName, email: claims.email };
      const token = signAuthToken(user);
      return sendJson(res, 200, { cloudConfigured: true, user, token });
    }

    return sendJson(res, 400, { error: 'Unsupported auth action' });
  } catch (err) {
    return sendJson(res, 500, { error: err?.message || 'Server error' });
  }
}
