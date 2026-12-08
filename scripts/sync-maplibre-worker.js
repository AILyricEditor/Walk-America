/**
 * Copies the MapLibre GL JS worker into public/ so the web build serves it at
 * /maplibre-gl-worker.mjs. Keeps the worker in sync with the installed version.
 */
const fs = require('fs');
const path = require('path');

const maplibreDir = path.join(__dirname, '..', 'node_modules', 'maplibre-gl');
const source = path.join(maplibreDir, 'dist', 'maplibre-gl-worker.mjs');
const targetDir = path.join(__dirname, '..', 'public');
const target = path.join(targetDir, 'maplibre-gl-worker.mjs');

fs.mkdirSync(targetDir, { recursive: true });
fs.copyFileSync(source, target);
console.log('Synced MapLibre GL JS worker to public/maplibre-gl-worker.mjs');
