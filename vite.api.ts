import { defineConfig } from 'vite';
// Packs the score service and the game's own rules into one file that the host can run.
export default defineConfig({ publicDir: false, build: { ssr: 'server/scores.ts', outDir: 'api', emptyOutDir: true, target: 'node22', rollupOptions: { output: { entryFileNames: 'scores.js' } } } });
