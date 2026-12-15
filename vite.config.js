import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import catalogHandler from './api/telegram-catalog.js';
import fileHandler from './api/telegram-file.js';
import adminCoreHandler from './api/admin-core.js';
import userAuthHandler from './api/user-auth.js';
import booksHubHandler from './api/books-hub.js';
import adminOpsHandler from './api/admin-operations.js';
import proxyBookHandler from './api/proxy-book.js';

function readJsonBody(req) {
  return new Promise((resolve) => {
    if (req.method === 'GET' || req.method === 'HEAD') return resolve({});
    let raw = '';
    req.on('data', (chunk) => (raw += chunk));
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        resolve({});
      }
    });
  });
}

function localApiDevPlugin() {
  return {
    name: 'local-api-dev-middleware',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith('/api/')) return next();

        const parsedUrl = new URL(req.url, 'http://localhost');
        req.query = Object.fromEntries(parsedUrl.searchParams.entries());
        req.body = await readJsonBody(req);

        res.status = (code) => {
          res.statusCode = code;
          return res;
        };
        res.json = (data) => {
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(data));
          return res;
        };
        res.send = (body) => {
          res.end(body);
          return res;
        };

        try {
          if (parsedUrl.pathname === '/api/telegram-catalog') {
            await catalogHandler(req, res);
          } else if (parsedUrl.pathname === '/api/telegram-file') {
            await fileHandler(req, res);
          } else if (parsedUrl.pathname === '/api/admin-core') {
            await adminCoreHandler(req, res);
          } else if (parsedUrl.pathname === '/api/user-auth') {
            await userAuthHandler(req, res);
          } else if (parsedUrl.pathname === '/api/books-hub') {
            await booksHubHandler(req, res);
          } else if (parsedUrl.pathname === '/api/admin-operations') {
            await adminOpsHandler(req, res);
          } else if (parsedUrl.pathname === '/api/proxy-book') {
            await proxyBookHandler(req, res);
          } else {
            next();
          }
        } catch (err) {
          res.statusCode = 500;
          res.end(JSON.stringify({ error: err.message }));
        }
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  Object.assign(process.env, env);

  return {
    plugins: [
      react(),
      tailwindcss(),
      localApiDevPlugin(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'logo.png',
          'favicon.svg',
          'apple-touch-icon.png',
          'icon-192.png',
          'icon-512.png',
        ],
        manifest: {
          name: 'AnantLibrary — Universal Digital Reader',
          short_name: 'AnantLibrary',
          description: 'Read, upload, and sync PDF & EPUB books offline and online.',
          theme_color: '#78350f',
          background_color: '#f7f2ea',
          display: 'standalone',
          orientation: 'any',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/icon-192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any maskable',
            },
            {
              src: '/icon-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2,mjs}'],
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/api\//],
          maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
    ],
    build: {
      target: ['es2020', 'safari15'],
    },
  };
});