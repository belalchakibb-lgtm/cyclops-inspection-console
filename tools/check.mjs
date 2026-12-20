// Syntax check of every CYCLOPS script: the server files, every script listed in index.html (the one list of app
// modules) and the service worker. Run with: npm run check
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { appScripts } from '../app-files.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const scripts = appScripts(readFileSync(join(root, 'index.html'), 'utf8'));
const files = ['server.mjs', 'kb.mjs', 'app-files.mjs', 'accounts-store.mjs', 'classroom.mjs', 'training-store.mjs', 'audit-store.mjs', 'doc-reader.mjs', 'daily-lesson.mjs', ...scripts, 'sw.js'];

let failed = 0;
for (const file of files) {
  try {
    execFileSync(process.execPath, ['--check', join(root, file)], { stdio: ['ignore', 'ignore', 'pipe'] });
  } catch (error) {
    failed++;
    console.error(`✗ ${file}\n${String(error.stderr || error.message).trim()}\n`);
  }
}
if (failed) {
  console.error(`${failed} of ${files.length} file(s) failed the syntax check.`);
  process.exit(1);
}
console.log(`Syntax check passed: ${files.length} files (${scripts.length} app scripts from index.html).`);
