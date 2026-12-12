import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import catalogHandler from './api/telegram-catalog.js';
import fileHandler from './api/telegram-file.js';

function telegramLocalDevPlugin() {
  return {
    name: 'telegram-local-dev-api',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith('/api/telegram-')) {
          return next();
        }

        const parsedUrl = new URL(req.url, 'http://localhost');
        req.query = Object.fromEntries(parsedUrl.searchParams.entries());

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
      telegramLocalDevPlugin(),
      VitePWA({
        registerType: 'autoUpdate',
        manifest: false,
        workbox: {
          navigateFallbackDenylist: [/^\/api\//],
        },
      }),
    ],
  };
});