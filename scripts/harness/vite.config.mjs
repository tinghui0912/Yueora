import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import tailwindcss from 'tailwindcss';
import autoprefixer from 'autoprefixer';
import harnessTailwindConfig from './tailwind.config.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../..');
const frozenSrc = path.resolve(__dirname, '../fixtures/numis-frozen/src');

export default defineConfig({
  root: __dirname,
  cacheDir: path.join(repoRoot, 'node_modules/.vite-harness'),
  server: {
    fs: {
      allow: [repoRoot],
    },
  },
  css: {
    postcss: {
      plugins: [tailwindcss(harnessTailwindConfig), autoprefixer()],
    },
  },
  resolve: {
    alias: {
      '@/components/ui/badge': path.join(frozenSrc, 'components/ui/badge.jsx'),
      '@/lib/utils': path.join(repoRoot, 'src/lib/utils.js'),
    },
  },
  plugins: [react()],
});
