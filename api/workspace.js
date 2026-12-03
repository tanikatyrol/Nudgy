import {
  getSql,
  isLocalFileMode,
  readJsonBody,
  readLocalDb,
  sendJson,
  verifyAuthToken,
  writeLocalDb,
} from './_db.js';

export default async function handler(req, res) {
  let sql = null;
  try {
    sql = await getSql();
  } catch (err) {
    return sendJson(res, 500, { error: err?.message || 'Database initialization error' });
  }
  const localMode = isLocalFileMode();

  if (!sql && !localMode) {
    return sendJson(res, 200, { cloudConfigured: false });
  }

  const authHeader = req.headers.authorization || '';
  const rawToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
  const claims = verifyAuthToken(rawToken);
  if (!claims) {
    return sendJson(res, 401, { error: 'Unauthorized session' });
  }

  try {
    if (req.method === 'GET') {
      if (sql) {
        const rows = await sql`
          SELECT data, updated_at
          FROM nudgy_workspaces
          WHERE user_id = ${claims.sub}
          LIMIT 1
        `;
        return sendJson(res, 200, {
          cloudConfigured: true,
          workspace: rows[0]?.data || null,
          updatedAt: rows[0]?.updated_at || null,
        });
      } else {
        const db = readLocalDb();
        const ws = db.workspaces[claims.sub] || null;
        return sendJson(res, 200, {
          cloudConfigured: true,
          workspace: ws,
          updatedAt: ws?.updatedAt || null,
        });
      }
    }

    if (req.method === 'POST' || req.method === 'PUT') {
      const body = await readJsonBody(req);
      const workspace = body.workspace;
      if (!workspace || typeof workspace !== 'object') {
        return sendJson(res, 400, { error: 'Missing workspace object' });
      }

      const nowISO = new Date().toISOString();
      const stamped = { ...workspace, updatedAt: nowISO };

      if (sql) {
        await sql`
          INSERT INTO nudgy_workspaces (user_id, data, updated_at)
          VALUES (${claims.sub}, ${JSON.stringify(stamped)}::jsonb, NOW())
          ON CONFLICT (user_id) DO UPDATE
          SET data = EXCLUDED.data, updated_at = NOW()
        `;
      } else {
        const db = readLocalDb();
        db.workspaces[claims.sub] = stamped;
        writeLocalDb(db);
      }

      return sendJson(res, 200, {
        cloudConfigured: true,
        updatedAt: nowISO,
      });
    }

    return sendJson(res, 405, { error: 'Method not allowed' });
  } catch (err) {
    return sendJson(res, 500, { error: err?.message || 'Workspace sync failed' });
  }
}
