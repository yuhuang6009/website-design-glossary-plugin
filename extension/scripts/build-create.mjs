import { copyFileSync, mkdirSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..', '..');
const srcDir = path.join(repoRoot, 'create');
const outDir = path.join(repoRoot, 'extension', 'create', 'shared');

mkdirSync(outDir, { recursive: true });
copyFileSync(path.join(srcDir, 'validate.mjs'), path.join(outDir, 'validate.mjs'));
let count = 0;
for (const name of readdirSync(path.join(srcDir, 'templates')).filter(file => file.endsWith('.json'))) {
  copyFileSync(path.join(srcDir, 'templates', name), path.join(outDir, name));
  count += 1;
}
console.log(`copied validate.mjs and ${count} template(s) → ${outDir}`);
