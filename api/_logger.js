import { getSql } from './_db.js';

const SENSITIVE_KEYS = new Set([
  'password',
  'password_hash',
  'token',
  'access_token',
  'googleAccessToken',
  'cookie',
  'authorization',
  'secret',
  'pin',
  'DATABASE_URL',
  'TELEGRAM_BOT_TOKEN',
]);

let tableReadyPromise = null;

export function redactValue(val, depth = 0) {
  if (depth > 4) return '[max-depth]';
  if (val == null) return val;
  if (Array.isArray(val)) return val.slice(0, 30).map((v) => redactValue(v, depth + 1));
  if (typeof val === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      if (SENSITIVE_KEYS.has(k) || /token|secret|password|cookie|auth/i.test(k)) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = redactValue(v, depth + 1);
      }
    }
    return out;
  }
  if (typeof val === 'string' && val.length > 500) {
    return `${val.slice(0, 500)}…`;
  }
  return val;
}

async function ensureAuditLogsTable(sql) {
  if (!tableReadyPromise) {
    tableReadyPromise = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS audit_logs (
          id BIGSERIAL PRIMARY KEY,
          category TEXT NOT NULL DEFAULT 'website',
          source TEXT NOT NULL DEFAULT 'api',
          level TEXT NOT NULL DEFAULT 'info',
          actor_email TEXT DEFAULT '',
          action TEXT NOT NULL DEFAULT '',
          message TEXT DEFAULT '',
          method TEXT DEFAULT '',
          path TEXT DEFAULT '',
          status_code INTEGER,
          duration_ms INTEGER,
          meta_json JSONB DEFAULT '{}'::jsonb,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;
      await sql`CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs (created_at DESC)`;
      await sql`CREATE INDEX IF NOT EXISTS idx_audit_logs_category ON audit_logs (category)`;
      await sql`CREATE INDEX IF NOT EXISTS idx_audit_logs_source ON audit_logs (source)`;
    })().catch((err) => {
      tableReadyPromise = null;
      throw err;
    });
  }
  await tableReadyPromise;
}

export async function writeAuditLog({
  category = 'website',
  source = 'api',
  level = 'info',
  actorEmail = '',
  action = '',
  message = '',
  method = '',
  path = '',
  statusCode = null,
  durationMs = null,
  meta = {},
}) {
  try {
    if (!process.env.DATABASE_URL) return;
    const sql = getSql();
    await ensureAuditLogsTable(sql);
    const safeMeta = redactValue(meta || {});
    await sql`
      INSERT INTO audit_logs (
        category, source, level, actor_email, action, message,
        method, path, status_code, duration_ms, meta_json
      )
      VALUES (
        ${String(category || 'website').toLowerCase()},
        ${String(source || 'api').toLowerCase()},
        ${String(level || 'info').toLowerCase()},
        ${String(actorEmail || '').toLowerCase()},
        ${String(action || '').slice(0, 160)},
        ${String(message || '').slice(0, 400)},
        ${String(method || '').toUpperCase().slice(0, 12)},
        ${String(path || '').slice(0, 300)},
        ${statusCode == null ? null : Number(statusCode)},
        ${durationMs == null ? null : Math.max(0, Math.round(Number(durationMs)))},
        ${JSON.stringify(safeMeta)}::jsonb
      )
    `;
  } catch {
    // Never break main request flow if logging fails
  }
}

export function withApiAudit(source, handler) {
  return async function auditedHandler(req, res) {
    const started = Date.now();
    const method = (req.method || 'GET').toUpperCase();
    const path = (req.originalUrl || req.url || '').split('?')[0] || `/api/${source}`;
    const action = req.query?.action || req.body?.action || `${method} ${source}`;

    const origJson = res.json?.bind(res);
    const origSend = res.send?.bind(res);
    const origEnd = res.end?.bind(res);
    let logged = false;

    const finalizeLog = (statusCode) => {
      if (logged) return;
      logged = true;
      const code = Number(statusCode || res.statusCode || 200);
      const level = code >= 500 ? 'error' : code >= 400 ? 'warn' : 'info';
      const actorEmail =
        req.body?.userEmail ||
        req.query?.email ||
        req.headers?.['x-actor-email'] ||
        '';

      void writeAuditLog({
        category: 'api',
        source,
        level,
        actorEmail,
        action,
        message: `${method} ${path} -> ${code}`,
        method,
        path,
        statusCode: code,
        durationMs: Date.now() - started,
        meta: {
          query: req.query || {},
          bodyKeys: req.body && typeof req.body === 'object' ? Object.keys(req.body) : [],
        },
      });
    };

    if (origJson) {
      res.json = (data) => {
        finalizeLog(res.statusCode);
        return origJson(data);
      };
    }
    if (origSend) {
      res.send = (body) => {
        finalizeLog(res.statusCode);
        return origSend(body);
      };
    }
    if (origEnd) {
      res.end = (...args) => {
        finalizeLog(res.statusCode);
        return origEnd(...args);
      };
    }

    try {
      return await handler(req, res);
    } catch (err) {
      finalizeLog(500);
      throw err;
    }
  };
}