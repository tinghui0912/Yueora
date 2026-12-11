import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import tailwindcss from 'tailwindcss';
import autoprefixer from 'autoprefixer';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../..');
const require = createRequire(import.meta.url);
const tailwindSrc = fs.readFileSync(path.join(repoRoot, 'tailwind.config.js'), 'utf8');
const tailwindModuleShim = { exports: {} };
new Function('module', 'exports', 'require', tailwindSrc)(tailwindModuleShim, tailwindModuleShim.exports, require);
const baseTailwindConfig = tailwindModuleShim.exports;

const standaloneTailwindConfig = {
  ...baseTailwindConfig,
  content: [
    path.join(__dirname, 'index.html'),
    path.join(__dirname, 'main.jsx'),
    path.join(repoRoot, 'src/components/**/*.{js,jsx,ts,tsx}'),
  ],
};

export default defineConfig({
  root: __dirname,
  cacheDir: path.join(repoRoot, 'node_modules/.vite-ds-visual'),
  server: {
    fs: {
      allow: [repoRoot],
    },
  },
  css: {
    postcss: {
      plugins: [tailwindcss(standaloneTailwindConfig), autoprefixer()],
    },
  },
  resolve: {
    alias: {
      '@': path.join(repoRoot, 'src'),
    },
  },
  plugins: [react()],
});
