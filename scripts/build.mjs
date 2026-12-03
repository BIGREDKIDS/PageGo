// Build script: assembles the deploy artifact under dist/ — the static app
// files the server hands out at run time, plus the server and its service
// declaration, which must sit in the build output so the built server can
// import them.
import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const dist = join(root, 'dist');

await mkdir(dist, { recursive: true });

const files = [
  'index.html',
  'PageGo.html',
  'style.css',
  'admin.css',
  'hub.css',
  'app.js',
  'admin.js',
  'hub.js',
  'sw.js',
  'manifest.webmanifest',
  'version.json',
  // Runtime files: the server and the service declaration it imports.
  'server.mjs',
  'service.mjs',
];

for (const file of files) {
  await writeFile(join(dist, file), await readFile(join(root, file)));
}

await cp(join(root, 'icons'), join(dist, 'icons'), { recursive: true });

console.log('built dist/');
