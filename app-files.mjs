// The one list of CYCLOPS app modules is the <script src="./…"> tags of index.html.
// The server (which files it serves), the offline copy (sw.js) and the syntax check (tools/check.mjs) all read it
// from there, so adding a module means adding its script tag to index.html and nothing else.

export function appScripts(html) {
  return [...String(html).matchAll(/<script\b[^>]*\bsrc="\.\/([\w.-]+\.js)"/g)].map((m) => m[1]);
}

// Other files the offline copy keeps (pages are cached as they are visited).
export const OFFLINE_EXTRAS = ['vendor/three.module.min.js', 'cyclops-field.css', 'cyclops-glass.css', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png'];

// sw.js is a template: the server fills in the version (a fingerprint of every cached file) and the file list.
// A template without its placeholders is refused, rather than silently shipping a stale offline copy.
export function fillServiceWorker(template, version, files) {
  const text = String(template);
  if (!text.includes("const VERSION = 'cyclops-dev';") || !text.includes('const FILES = [];')) throw new Error('sw.js placeholders are missing.');
  return text
    .replace("const VERSION = 'cyclops-dev';", `const VERSION = 'cyclops-${version}';`)
    .replace('const FILES = [];', `const FILES = ${JSON.stringify(files.map((f) => `/${f}`))};`);
}
