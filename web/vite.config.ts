import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';
import { agentBriefPlugin } from './agent-brief.mjs';

export default defineConfig({
  plugins: [react(), tailwindcss(), agentBriefPlugin(fileURLToPath(new URL('../deployments/bsc.json', import.meta.url)))],
  base: './',
  server: { fs: { allow: ['..'] } },
  build: { target: 'es2022' },
});
