import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(resolve(root, 'index.html'), 'utf8');
const fail = message => { console.error('AURORA VALIDATION FAILED:', message); process.exitCode = 1; };
if (!/^<!doctype html>/i.test(html.trimStart())) fail('index.html is missing its HTML5 doctype.');
if (!/<html[\s>]/i.test(html) || !/<\/html>\s*$/i.test(html)) fail('index.html document boundaries are incomplete.');

const requiredIds = ['intro','settingsOverlay','joystick','lookZone','travelOverlay','journalOverlay','atlasOverlay','dialogueOverlay'];
for (const id of requiredIds) {
  if (!new RegExp('\\bid=["\\']' + id + '["\\']').test(html)) fail('Required interface element is missing: #' + id);
}
const requiredFeatures = [
  'window.__auroraStartGame','function applyWorldBiome','function drawExpeditionAtlas',
  'function landOnSelectedWorld','function updateUI','function animate',
  'function exportPortableCampaign','function importPortableCampaign',
  'function applyTouchControlPreferences','webglcontextlost'
];
for (const feature of requiredFeatures) if (!html.includes(feature)) fail('Required game system marker is missing: ' + feature);

const tags = [...html.matchAll(/<script\\b([^>]*)>([\\s\\S]*?)<\\/script>/gi)];
if (!tags.length) fail('No inline script blocks were found.');
let checked = 0, modules = 0;
for (let index = 0; index < tags.length; index++) {
  const attrs = tags[index][1], source = tags[index][2];
  const type = (attrs.match(/\\btype=["']([^"']+)["']/i) || [,''])[1].toLowerCase();
  if (/\\bsrc=/i.test(attrs) || !source.trim()) continue;
  if (type === 'importmap') {
    try { JSON.parse(source); } catch (error) { fail('Invalid import map JSON: ' + error.message); }
    checked++;
    continue;
  }
  const args = type === 'module' ? ['--check','--input-type=module'] : ['--check'];
  const result = spawnSync(process.execPath, args, { input: source, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  if (result.status !== 0) fail('Inline script ' + index + ' failed Node syntax validation:\\n' + (result.stderr || result.stdout || 'Unknown parser error'));
  else { checked++; if (type === 'module') modules++; }
}
if (modules !== 1) fail('Expected one main ES module, found ' + modules + '.');
if (!process.exitCode) console.log('AURORA source validation passed: ' + checked + ' inline script/import-map blocks checked; required interface and core-system markers present.');
