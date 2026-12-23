import { defineConfig } from 'vite';

// SITE_URL: URL pública final (para og:image absoluta). Se inyecta en index.html.
const SITE_URL = (process.env.SITE_URL || 'https://anonimouscubacon-gif.github.io/feliz-cumple-lechuguita/').replace(/\/?$/, '/');

export default defineConfig({
  base: './',
  build: { target: 'es2020', chunkSizeWarningLimit: 900, assetsInlineLimit: 0 },
  plugins: [
    {
      name: 'site-url',
      transformIndexHtml: (html) => html.replaceAll('%SITE_URL%', SITE_URL),
    },
  ],
  test: { environment: 'node', include: ['tests/**/*.test.js'] },
});
