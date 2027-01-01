import crypto from 'crypto';
import { getSql } from './_db.js';
import { verifyAdminRequest } from './_auth.js';

function hashIp(ip = '') {
  if (!ip) return '';
  const salt = process.env.LOG_IP_SALT || 'anant-library-log-salt';
  return crypto.createHash('sha256').update(`${salt}:${ip}`).digest('hex').slice(0, 16);
}

function detectDevice(ua = '') {
  const s = ua.toLowerCase();
  if (/ipad|tablet/.test(s)) return 'tablet';
  if (/mobi|android|iphone/.test(s)) return 'mobile';
  return 'desktop';
}

function summarizeBrowser(ua = '') {
  if (/edg\//i.test(ua)) return 'Edge';
  if (/opr\//i.test(ua) || /opera/i.test(ua)) return 'Opera';
  if (/chrome|crios/i.test(ua)) return 'Chrome';
  if (/firefox|fxios/i.test(ua)) return 'Firefox';
  if (/safari/i.test(ua)) return 'Safari';
  return 'Browser';
}

export default async function handler(req, res) {
  const sql = getSql();

  try {
    if (req.method === 'POST') {
      const body = req.body || {};
      const action = String(body.action || 'PAGE_VIEW').slice(0, 40);
      const actorKey = String(body.actor_key || 'Guest-UNKNOWN').slice(0, 120);
      const actorType = ['guest', 'user', 'admin'].includes(body.actor_type)
        ? body.actor_type
        : 'guest';
      const sessionId = String(body.session_id || 'sess_unknown').slice(0, 80);
      const path = String(body.path || '/').slice(0, 240);

      const ua = String(req.headers['user-agent'] || '');
      const rawIp =
        String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
        req.socket?.remoteAddress ||
        '';

      const meta = {
        ...(body.meta && typeof body.meta === 'object' ? body.meta : {}),
        viewport: body.viewport || '',
      };

      const rows = await sql`
        INSERT INTO user_activity_logs (
          actor_key,
          actor_type,
          session_id,
          action,
          path,
          book_id,
          book_title,
          book_format,
          shelf_source,
          device_type,
          browser_summary,
          referrer,
          ip_hash,
          meta
        )
        VALUES (
          ${actorKey},
          ${actorType},
          ${sessionId},
          ${action},
          ${path},
          ${body.book_id ? String(body.book_id).slice(0, 100) : null},
          ${body.book_title ? String(body.book_title).slice(0, 220) : null},
          ${body.book_format ? String(body.book_format).slice(0, 20) : null},
          ${body.shelf_source ? String(body.shelf_source).slice(0, 60) : null},
          ${detectDevice(ua)},
          ${summarizeBrowser(ua)},
          ${body.referrer ? String(body.referrer).slice(0, 300) : null},
          ${hashIp(rawIp)},
          ${JSON.stringify(meta)}::jsonb
        )
        RETURNING *
      `;

      return res.status(200).json({ ok: true, log: rows[0] });
    }

    if (req.method === 'GET') {
      const admin = verifyAdminRequest(req);
      if (!admin) {
        return res.status(401).json({ error: 'Admin authentication required' });
      }

      const limit = Math.min(500, Math.max(1, Number(req.query?.limit || 200)));
      const actionFilter = String(req.query?.action || '').trim();

      const rows = actionFilter
        ? await sql`
            SELECT * FROM user_activity_logs
            WHERE action = ${actionFilter}
            ORDER BY created_at DESC
            LIMIT ${limit}
          `
        : await sql`
            SELECT * FROM user_activity_logs
            ORDER BY created_at DESC
            LIMIT ${limit}
          `;

      return res.status(200).json({ logs: rows });
    }

    if (req.method === 'DELETE') {
      const admin = verifyAdminRequest(req);
      if (!admin) {
        return res.status(401).json({ error: 'Admin authentication required' });
      }

      await sql`DELETE FROM user_activity_logs`;
      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Activity log error' });
  }
}