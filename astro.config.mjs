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
  security: {
    csp: { styleDirective: { resources: [{ resource: "'unsafe-inline'", kind: 'attribute' }] } },
  },
  build: { inlineStylesheets: 'never' },
});
