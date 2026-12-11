import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      '/proxy-gutenberg': {
        target: 'https://www.gutenberg.org',
        changeOrigin: true,
        followRedirects: true,
        rewrite: (path) => path.replace(/^\/proxy-gutenberg/, ''),
      },
      '/proxy-archive': {
        target: 'https://archive.org',
        changeOrigin: true,
        followRedirects: true,
        rewrite: (path) => path.replace(/^\/proxy-archive/, ''),
      },
    },
  },
});