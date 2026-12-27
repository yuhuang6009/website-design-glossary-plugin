import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..', '..');
const src = path.join(repoRoot, 'terms', 'terms.json');
const out = path.join(repoRoot, 'extension', 'src', 'terms.data.js');

const terms = JSON.parse(readFileSync(src, 'utf8'));
if (!Array.isArray(terms)) throw new Error('terms/terms.json must be an array');

const banner =
  '// Generated from terms/terms.json — do not edit by hand; run: node extension/scripts/build-terms.mjs\n';
writeFileSync(out, `${banner}globalThis.__DTL_TERMS_DATA = ${JSON.stringify(terms, null, 2)};\n`, 'utf8');
console.log(`wrote ${out} (${terms.length} terms)`);
