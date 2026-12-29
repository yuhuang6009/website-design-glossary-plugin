import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..', '..');
const srcDir = path.join(repoRoot, 'create');
const outDir = path.join(repoRoot, 'extension', 'create', 'shared');

const FONT_FILES = {
  'silkscreen-latin': ['fonts/paper/silkscreen-latin.woff2', 'font/woff2'],
  'pixelify-latin': ['fonts/paper/pixelify-sans-latin.woff2', 'font/woff2'],
  'plex-mono-400': ['fonts/paper/ibm-plex-mono-400-latin.woff2', 'font/woff2'],
  'plex-mono-500': ['fonts/paper/ibm-plex-mono-500-latin.woff2', 'font/woff2'],
  'jersey-15': ['fonts/paper/jersey-15-latin.woff2', 'font/woff2'],
  'instrument-serif-400': ['fonts/warm/instrument-serif-400.woff2', 'font/woff2'],
  'instrument-serif-400-italic': ['fonts/warm/instrument-serif-400-italic.woff2', 'font/woff2'],
  'bodoni-moda-var': ['fonts/editorial/bodoni-moda-var.woff2', 'font/woff2'],
  'bodoni-moda-var-italic': ['fonts/editorial/bodoni-moda-var-italic.woff2', 'font/woff2'],
};

mkdirSync(outDir, { recursive: true });
copyFileSync(path.join(srcDir, 'validate.mjs'), path.join(outDir, 'validate.mjs'));

let count = 0;
for (const name of readdirSync(path.join(srcDir, 'templates')).filter(file => file.endsWith('.json'))) {
  copyFileSync(path.join(srcDir, 'templates', name), path.join(outDir, name));
  count += 1;
}

const fonts = {};
for (const [key, [relative, mime]] of Object.entries(FONT_FILES)) {
  const data = readFileSync(path.join(srcDir, 'assets', relative));
  fonts[key] = `data:${mime};base64,${data.toString('base64')}`;
}
const fontScript = `globalThis.__DTL_CREATE_FONTS = ${JSON.stringify(fonts)};\n`;
writeFileSync(path.join(outDir, 'fonts.data.js'), fontScript, 'utf8');

console.log(`copied validate.mjs, ${count} template(s) and ${Object.keys(fonts).length} font(s) → ${outDir}`);
