import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  site: 'https://runlumi.app',
  base: '/webapps',
  outDir: './dist/webapps',
  output: 'static',
  trailingSlash: 'never',
  integrations: [react()],
  vite: { plugins: [tailwindcss()] },
  devToolbar: { enabled: false },
  markdown: { syntaxHighlight: false },
  // scripts/headers (copied to dist/_headers) is the single authoritative CSP.
  // Enabling Astro's meta CSP breaks GA4 (omits googletagmanager.com from script-src)
  // and injects a style-src SHA-256 hash that makes CSP3 ignore 'unsafe-inline'
  // for runtime <style> elements inside React tool islands.
  security: {
    csp: false,
  },
  build: { inlineStylesheets: 'never' },
});
