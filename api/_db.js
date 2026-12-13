import dns from 'dns';
import pg from 'pg';

const { Pool } = pg;

const customResolver = new dns.Resolver();
customResolver.setServers(['1.1.1.1', '8.8.8.8']);

let poolPromise = null;

function getCleanDatabaseUrl() {
  let rawUrl = (process.env.DATABASE_URL || '').trim();
  if (rawUrl.startsWith('psql ')) {
    rawUrl = rawUrl.slice(5).trim();
  }
  rawUrl = rawUrl.replace(/^['"]+|['"]+$/g, '').trim();
  if (!rawUrl) {
    throw new Error('DATABASE_URL is missing in environment variables');
  }
  return rawUrl;
}

function resolveIpv4ViaCloudflare(hostname) {
  return new Promise((resolve) => {
    customResolver.resolve4(hostname, (err, addresses) => {
      if (!err && Array.isArray(addresses) && addresses.length > 0) {
        resolve(addresses[0]);
      } else {
        resolve(hostname);
      }
    });
  });
}

async function initPool() {
  const dbUrl = getCleanDatabaseUrl();
  const parsed = new URL(dbUrl);
  const originalHost = parsed.hostname;
  const resolvedIp = await resolveIpv4ViaCloudflare(originalHost);

  return new Pool({
    user: decodeURIComponent(parsed.username),
    password: decodeURIComponent(parsed.password),
    host: resolvedIp,
    port: Number(parsed.port) || 5432,
    database: parsed.pathname.replace(/^\//, ''),
    ssl: {
      rejectUnauthorized: false,
      servername: originalHost,
    },
    max: 5,
    connectionTimeoutMillis: 15000,
  });
}

export function getSql() {
  return async function sql(strings, ...values) {
    if (!poolPromise) {
      poolPromise = initPool().catch((err) => {
        poolPromise = null;
        throw err;
      });
    }
    const activePool = await poolPromise;

    let text = '';
    for (let i = 0; i < strings.length; i++) {
      text += strings[i];
      if (i < values.length) {
        text += `$${i + 1}`;
      }
    }
    const result = await activePool.query(text, values);
    return result.rows;
  };
}