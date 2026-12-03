import {
  createPasswordRecord,
  getGoogleClientId,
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

async function verifyGoogleCredentials({ accessToken, idToken }) {
  if (accessToken) {
    const resp = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!resp.ok) {
      throw new Error('Could not verify Google sign-in token.');
    }
    const info = await resp.json();
    if (!info?.email || info.email_verified === false) {
      throw new Error('Google account does not have a verified email address.');
    }
    return {
      sub: String(info.sub || ''),
      email: normalizeEmail(info.email),
      name: String(info.name || info.given_name || info.email.split('@')[0]).trim(),
      avatar: info.picture ? String(info.picture) : null,
    };
  }

  if (idToken) {
    const resp = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`
    );
    if (!resp.ok) {
      throw new Error('Could not verify Google ID token.');
    }
    const info = await resp.json();
    const configuredClientId = getGoogleClientId();
    if (configuredClientId && info.aud !== configuredClientId) {
      throw new Error('Google token audience mismatch.');
    }
    if (!info?.email || String(info.email_verified) === 'false') {
      throw new Error('Google account email is not verified.');
    }
    return {
      sub: String(info.sub || ''),
      email: normalizeEmail(info.email),
      name: String(info.name || info.given_name || info.email.split('@')[0]).trim(),
      avatar: info.picture ? String(info.picture) : null,
    };
  }

  throw new Error('Missing Google credential token.');
}

export default async function handler(req, res) {
  let sql = null;
  try {
    sql = await getSql();
  } catch (err) {
    return sendJson(res, 500, { error: err?.message || 'Database initialization error' });
  }
  const localMode = isLocalFileMode();

  if (req.method === 'GET') {
    return sendJson(res, 200, {
      cloudConfigured: Boolean(sql || localMode),
      googleClientId: getGoogleClientId() || null,
    });
  }

  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Method not allowed' });
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch {
    return sendJson(res, 400, { error: 'Invalid JSON request body' });
  }

  const { action } = body || {};

  try {
    // Google OAuth Sign-In / Sign-Up (works both with Cloud Postgres and before DB is attached)
    if (action === 'google') {
      const profile = await verifyGoogleCredentials({
        accessToken: body.accessToken,
        idToken: body.idToken,
      });

      if (!sql && !localMode) {
        return sendJson(res, 200, {
          cloudConfigured: false,
          verifiedGoogleProfile: profile,
        });
      }

      const id = makeUserId(profile.email);
      const initialWorkspace = body.initialWorkspace || {};

      if (sql) {
        const existing = await sql`
          SELECT id, name, email, avatar_url
          FROM nudgy_users
          WHERE email = ${profile.email}
          LIMIT 1
        `;
        let user;
        let workspace = null;
        let isNewUser = false;

        if (existing.length > 0) {
          const row = existing[0];
          const updatedAvatar = profile.avatar || row.avatar_url || null;
          await sql`
            UPDATE nudgy_users
            SET avatar_url = ${updatedAvatar}, google_sub = ${profile.sub}
            WHERE id = ${row.id}
          `;
          const wsRows = await sql`
            SELECT data FROM nudgy_workspaces WHERE user_id = ${row.id} LIMIT 1
          `;
          workspace = wsRows[0]?.data || null;
          user = {
            id: row.id,
            name: row.name,
            email: row.email,
            avatar: updatedAvatar,
            provider: 'google',
          };
        } else {
          isNewUser = true;
          await sql`
            INSERT INTO nudgy_users (id, name, email, password_salt, password_hash, avatar_url, google_sub)
            VALUES (${id}, ${profile.name}, ${profile.email}, '', '', ${profile.avatar}, ${profile.sub})
          `;
          await sql`
            INSERT INTO nudgy_workspaces (user_id, data, updated_at)
            VALUES (${id}, ${JSON.stringify(initialWorkspace)}::jsonb, NOW())
            ON CONFLICT (user_id) DO UPDATE
            SET data = EXCLUDED.data, updated_at = NOW()
          `;
          workspace = initialWorkspace;
          user = {
            id,
            name: profile.name,
            email: profile.email,
            avatar: profile.avatar,
            provider: 'google',
          };
        }

        const token = signAuthToken(user);
        return sendJson(res, 200, {
          cloudConfigured: true,
          isNewUser,
          user,
          workspace,
          token,
        });
      } else {
        const db = readLocalDb();
        const existing = db.users[profile.email];
        let user;
        let workspace;
        let isNewUser = false;

        if (existing) {
          existing.avatar = profile.avatar || existing.avatar || null;
          existing.googleSub = profile.sub;
          writeLocalDb(db);
          user = {
            id: existing.id,
            name: existing.name,
            email: existing.email,
            avatar: existing.avatar,
            provider: 'google',
          };
          workspace = db.workspaces[existing.id] || null;
        } else {
          isNewUser = true;
          db.users[profile.email] = {
            id,
            name: profile.name,
            email: profile.email,
            salt: '',
            hash: '',
            avatar: profile.avatar,
            googleSub: profile.sub,
            createdAt: new Date().toISOString(),
          };
          db.workspaces[id] = {
            ...initialWorkspace,
            updatedAt: new Date().toISOString(),
          };
          writeLocalDb(db);
          user = {
            id,
            name: profile.name,
            email: profile.email,
            avatar: profile.avatar,
            provider: 'google',
          };
          workspace = initialWorkspace;
        }

        const token = signAuthToken(user);
        return sendJson(res, 200, {
          cloudConfigured: true,
          isNewUser,
          user,
          workspace,
          token,
        });
      }
    }

    if (!sql && !localMode) {
      return sendJson(res, 200, { cloudConfigured: false });
    }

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
          SELECT id, name, email, password_salt, password_hash, avatar_url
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
        if (!row.password_hash) {
          return sendJson(res, 401, {
            error: "This account was created with Google. Please click 'Continue with Google' above.",
          });
        }
        if (!verifyPasswordRecord(password, row.password_salt, row.password_hash)) {
          return sendJson(res, 401, { error: 'Incorrect password. Please try again.' });
        }

        const wsRows = await sql`
          SELECT data, updated_at FROM nudgy_workspaces WHERE user_id = ${row.id} LIMIT 1
        `;
        const user = {
          id: row.id,
          name: row.name,
          email: row.email,
          avatar: row.avatar_url || null,
        };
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
        if (!found.hash) {
          return sendJson(res, 401, {
            error: "This account was created with Google. Please click 'Continue with Google' above.",
          });
        }
        if (!verifyPasswordRecord(password, found.salt, found.hash)) {
          return sendJson(res, 401, { error: 'Incorrect password. Please try again.' });
        }
        const user = {
          id: found.id,
          name: found.name,
          email: found.email,
          avatar: found.avatar || null,
        };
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
