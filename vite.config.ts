import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Every browser that can run this reads woff2, so the older copies of the fonts stay out of the page.
const slimFonts = { name: 'slim-fonts', enforce: 'pre' as const, transform: (code: string, id: string) => (/@fontsource.*\.css/.test(id) ? code.replace(/,\s*url\([^)]*\.woff\)\s*format\(['"]woff['"]\)/g, '') : undefined) };
// One self-contained page: no outside requests, which game portals also ask for.
export default defineConfig({ base: './', plugins: [slimFonts, viteSingleFile()], build: { target: 'es2022', assetsInlineLimit: 1e8 } });
