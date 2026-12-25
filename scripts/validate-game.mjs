import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { runInNewContext } from 'node:vm';
import assert from 'node:assert/strict';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(resolve(root, 'index.html'), 'utf8');
const fail = message => { console.error('AURORA VALIDATION FAILED:', message); process.exitCode = 1; };
if (!/^<!doctype html>/i.test(html.trimStart())) fail('index.html is missing its HTML5 doctype.');
if (!/<html[\s>]/i.test(html) || !/<\/html>\s*$/.test(html)) fail('index.html document boundaries are incomplete.');

const requiredIds = ['intro','settingsOverlay','joystick','lookZone','travelOverlay','journalOverlay','atlasOverlay','dialogueOverlay'];
for (const id of requiredIds) if (!html.includes('id="' + id + '"')) fail('Required interface element is missing: #' + id);
const requiredFeatures = [
  'window.__auroraStartGame','function applyWorldBiome','function drawExpeditionAtlas','function isSpeciesEncountered','function addPlanetaryFauna','function isSpeciesNativeToBiome','function captureWildlifeHabitatRecords','function restoreWildlifeHabitatRecords','Crystalback','Prismwing','Mirebell',
  'function landOnSelectedWorld','function updateUI','function animate',
  'function exportPortableCampaign','function importPortableCampaign',
  'function applyTouchControlPreferences','webglcontextlost'
];
for (const feature of requiredFeatures) if (!html.includes(feature)) fail('Required game system marker is missing: ' + feature);

const tags = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
if (!tags.length) fail('No inline script blocks were found.');
let checked = 0, modules = 0;
for (let index = 0; index < tags.length; index++) {
  const attrs = tags[index][1], source = tags[index][2];
  const type = (attrs.match(/\btype=["']([^"']+)["']/i) || [,''])[1].toLowerCase();
  if (/\bsrc=/i.test(attrs) || !source.trim()) continue;
  if (type === 'importmap') {
    try { JSON.parse(source); } catch (error) { fail('Invalid import map JSON: ' + error.message); }
    checked++;
    continue;
  }
  if (type === 'module') modules++;
  const args = type === 'module' ? ['--check','--input-type=module'] : ['--check'];
  const result = spawnSync(process.execPath, args, { input: source, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  if (result.status !== 0) fail('Inline script ' + index + ' failed Node syntax validation:\n' + (result.stderr || result.stdout || 'Unknown parser error'));
  else checked++;
}
if (modules !== 1) fail('Expected one main ES module, found ' + modules + '.');

const validatorStart = html.indexOf('function validatePortableCampaign(');
const validatorEnd = html.indexOf('function exportPortableCampaign', validatorStart);
if (validatorStart < 0 || validatorEnd < 0) fail('Portable campaign validator could not be isolated for tests.');
else {
  const isolated = html.slice(validatorStart, validatorEnd) + ';globalThis.validatePortableCampaign = validatePortableCampaign;';
  const sandbox = {};
  try {
    runInNewContext(isolated, sandbox, { timeout: 1000 });
    const validate = sandbox.validatePortableCampaign;
    assert.equal(validate({ playerName: 'Cadet', saveVersion: 2, planetData: { worldProfiles: {} } }), '');
    assert.equal(validate({ playerName: 'Legacy Captain' }), '');
    assert.match(validate({ saveVersion: 3 }), /unsupported newer version/i);
    assert.match(validate({ credits: -1 }), /credit balance/i);
    assert.match(validate({ skills: [] }), /skill record/i);
    assert.match(validate({ crewMind: {} }), /crew memory/i);
    assert.match(validate({ planetData: { worldProfiles: { 50: {} } } }), /planetary archive entry/i);
    assert.match(validate({ deepSpaceJournal: Array.from({ length: 13 }, () => ({ kind: 'comet', description: 'A', origin: 'AURORA', at: new Date().toISOString() })) }), /deep-space sightings journal/i);
    assert.match(validate({ deepSpaceJournal: [{ kind: 'unknown', description: 'A', origin: 'AURORA', at: new Date().toISOString() }] }), /deep-space sightings journal/i);
    assert.equal(validate({ deepSpaceJournal: [{ kind: 'comet', description: 'A pale comet.', origin: 'AURORA', at: new Date().toISOString() }] }), '');
    assert.equal(validate({ planetData: { playerPet: { kind: 'mossback' } } }), '');
    assert.match(validate({ planetData: { playerPet: { kind: 'unknown' } } }), /alien companion is unsupported/i);
    assert.match(validate({ planetData: { playerPet: [] } }), /alien companion record is malformed/i);
    assert.equal(validate({ planetData: { speciesEncountered: [0, 2] } }), '');
    assert.match(validate({ planetData: { speciesEncountered: [50] } }), /species encounter record is malformed/i);
    assert.match(validate({ planetData: { worldProfiles: { 0: { speciesEncountered: ['invalid'] } } } }), /planetary species encounter record is malformed/i);
    assert.equal(validate({ planetData: { speciesEncounterRecords: [{ speciesIndex: 1, firstSeenAt: new Date().toISOString(), localDay: 2, localHour: 9, x: 4.2, z: -3.1 }] } }), '');
    assert.match(validate({ planetData: { speciesEncounterRecords: [{ speciesIndex: 1, firstSeenAt: 'not-a-date', localDay: 2, localHour: 9, x: 4, z: 3 }] } }), /species encounter timeline is malformed/i);
    assert.match(validate({ planetData: { worldProfiles: { 0: { speciesEncounterRecords: [{ speciesIndex: 1, firstSeenAt: new Date().toISOString(), localDay: 2, localHour: 24, x: 4, z: 3 }] } } } }), /planetary species encounter timeline is malformed/i);
    assert.equal(validate({ planetData: { wildlifeHabitatRecords: [{ speciesIndex: 3, x: 1, z: -2, homeX: 0, homeZ: 0 }] } }), '');
    assert.match(validate({ planetData: { wildlifeHabitatRecords: [{ speciesIndex: 3, x: 101, z: 0, homeX: 0, homeZ: 0 }] } }), /wildlife habitat archive is malformed/i);
    assert.match(validate({ planetData: { wildlifeHabitatRecords: [{ speciesIndex: 3, x: 0, z: 0, homeX: 0, homeZ: 0 }, { speciesIndex: 3, x: 1, z: 1, homeX: 0, homeZ: 0 }] } }), /wildlife habitat archive is malformed/i);
    assert.match(validate({ planetData: { worldProfiles: { 0: { wildlifeHabitatRecords: [{ speciesIndex: 3, x: 0, z: 0, homeX: 0, homeZ: NaN }] } } } }), /planetary wildlife habitat archive is malformed/i);
    checked++;
    console.log('Portable campaign validation tests passed: 13 valid/invalid cases.');
  } catch (error) {
    fail('Portable campaign validation tests failed: ' + error.message);
  }
}


const startupStart = html.indexOf('function readStartupCampaign(){');
const startupEnd = html.indexOf('const deepSpacePhenomena=[]', startupStart);
if (validatorStart < 0 || validatorEnd < 0 || startupStart < 0 || startupEnd < 0) fail('Campaign recovery helpers could not be isolated for tests.');
else {
  const startupSource = html.slice(startupStart, startupEnd);
  const helperSource = html.slice(validatorStart, validatorEnd) + ';' + startupSource + ';globalThis.readStartupCampaign = readStartupCampaign;';
  const makeStorage = initial => {
    const values = new Map(Object.entries(initial || {}));
    return { getItem: key => values.has(key) ? values.get(key) : null, setItem: (key, value) => values.set(key, String(value)), removeItem: key => values.delete(key), values };
  };
  try {
    const sandbox = { localStorage: makeStorage(), window: {} };
    runInNewContext(helperSource, sandbox, { timeout: 1000 });
    const validPrimary = { saveVersion: 2, playerName: 'Current Captain' };
    const validBackup = { saveVersion: 2, playerName: 'Recovered Captain' };
    sandbox.localStorage = makeStorage({ beyondStarsSave: JSON.stringify(validPrimary), 'beyondStarsSave.backup': JSON.stringify(validBackup) });
    sandbox.window = {};
    assert.equal(sandbox.readStartupCampaign().playerName, 'Current Captain');
    assert.equal(sandbox.window.__auroraRecoveredCampaign, undefined);

    sandbox.localStorage = makeStorage({ beyondStarsSave: '{broken-json', 'beyondStarsSave.backup': JSON.stringify(validBackup) });
    sandbox.window = {};
    assert.equal(sandbox.readStartupCampaign().playerName, 'Recovered Captain');
    assert.equal(JSON.parse(sandbox.localStorage.getItem('beyondStarsSave')).playerName, 'Recovered Captain');
    assert.equal(sandbox.window.__auroraRecoveredCampaign, true);

    sandbox.localStorage = makeStorage({ 'beyondStarsSave.backup': JSON.stringify(validBackup) });
    sandbox.window = {};
    assert.equal(sandbox.readStartupCampaign().playerName, 'Recovered Captain');
    assert.equal(sandbox.window.__auroraRecoveredCampaign, true);

    sandbox.localStorage = makeStorage({ beyondStarsSave: JSON.stringify({ saveVersion: 3, playerName: 'Future Captain' }), 'beyondStarsSave.backup': JSON.stringify(validBackup) });
    sandbox.window = {};
    assert.equal(sandbox.readStartupCampaign(), null);
    assert.equal(JSON.parse(sandbox.localStorage.getItem('beyondStarsSave')).playerName, 'Future Captain');
    assert.equal(sandbox.window.__auroraFutureSave, true);

    sandbox.localStorage = makeStorage({ beyondStarsSave: '{broken-json', 'beyondStarsSave.backup': '{also-broken' });
    sandbox.window = {};
    assert.equal(sandbox.readStartupCampaign(), null);
    assert.equal(sandbox.localStorage.getItem('beyondStarsSave'), '{broken-json');
    checked++;
    console.log('Campaign startup recovery tests passed: 5 primary/backup/future-version cases.');
  } catch (error) {
    fail('Campaign startup recovery tests failed: ' + error.message);
  }
}


const discoveryStart = html.indexOf('function isSpeciesEncountered(');
const discoveryEnd = html.indexOf('function applyWorldProfileRuntimeState', discoveryStart);
if (discoveryStart < 0 || discoveryEnd < 0) fail('Per-species discovery predicate could not be isolated for tests.');
else {
  const discoverySource = html.slice(discoveryStart, discoveryEnd) + ';globalThis.isSpeciesEncountered = isSpeciesEncountered;';
  const discoverySandbox = {};
  try {
    runInNewContext(discoverySource, discoverySandbox, { timeout: 1000 });
    const knows = discoverySandbox.isSpeciesEncountered;
    assert.equal(knows(0, false, { wildlifeSeen: true }), false);
    assert.equal(knows(1, false, { speciesEncountered: [1] }), true);
    assert.equal(knows(2, false, { speciesEncountered: [1] }), false);
    assert.equal(knows(3, false, { speciesSightings: [3] }), true);
    assert.equal(knows(4, true, { wildlifeSeen: true }), false);
    assert.equal(knows(4, true, { rareWildlifeSeen: true }), true);
    checked++;
    console.log('Species discovery visibility tests passed: 6 spoiler-gating cases.');
  } catch (error) {
    fail('Species discovery visibility tests failed: ' + error.message);
  }
}


const biomeMapStart = html.indexOf('const nativeSpeciesBiomes=');
const biomeMapEnd = html.indexOf('function applyWorldBiome', biomeMapStart);
if (biomeMapStart < 0 || biomeMapEnd < 0) fail('Native species biome distribution could not be isolated for tests.');
else {
  const biomeSource = html.slice(biomeMapStart, biomeMapEnd) + ';globalThis.isSpeciesNativeToBiome = isSpeciesNativeToBiome;';
  const biomeSandbox = {};
  try {
    runInNewContext(biomeSource, biomeSandbox, { timeout: 1000 });
    const native = biomeSandbox.isSpeciesNativeToBiome;
    assert.equal(native(3, 2), true);
    assert.equal(native(3, 1), false);
    assert.equal(native(4, 3), true);
    assert.equal(native(4, 6), false);
    assert.equal(native(5, 6), true);
    assert.equal(native(5, 2), false);
    assert.equal(native(0, 8), true);
    checked++;
    console.log('Biome-native species distribution tests passed: 7 habitat cases.');
  } catch (error) {
    fail('Biome-native species distribution tests failed: ' + error.message);
  }
}

const habitatHelperStart = html.indexOf('function captureWildlifeHabitatRecords(');
const habitatHelperEnd = html.indexOf('function applyWorldProfileRuntimeState', habitatHelperStart);
if (habitatHelperStart < 0 || habitatHelperEnd < 0) fail('Wildlife habitat persistence helpers could not be isolated for tests.');
else {
  const habitatSource = html.slice(habitatHelperStart, habitatHelperEnd) + ';globalThis.captureWildlifeHabitatRecords=captureWildlifeHabitatRecords;globalThis.restoreWildlifeHabitatRecords=restoreWildlifeHabitatRecords;';
  const habitatSandbox = {};
  try {
    runInNewContext(habitatSource, habitatSandbox, { timeout: 1000 });
    const center = { x: 10, z: 20 };
    const actors = [
      { speciesIndex: 3, rare: false, spawnX: 11, spawnZ: 22, homeX: 11, homeZ: 22, group: { visible: true, position: { x: 13.25, z: 24.5 } }, state: 'graze', stateUntil: 50 },
      { speciesIndex: 4, rare: false, spawnX: 5, spawnZ: 6, homeX: 5, homeZ: 6, group: { visible: false, position: { x: 7, z: 8 } }, state: 'wander', stateUntil: 0 },
      { speciesIndex: 99, rare: true, spawnX: 0, spawnZ: 0, homeX: 0, homeZ: 0, group: { visible: true, position: { x: 0, z: 0 } }, state: 'rest', stateUntil: 0 }
    ];
    const records = habitatSandbox.captureWildlifeHabitatRecords(actors, center);
    assert.deepEqual(JSON.parse(JSON.stringify(records)), [{ speciesIndex: 3, x: 3.25, z: 4.5, homeX: 1, homeZ: 2 }]);
    actors[0].group.position.x = 90; actors[0].group.position.z = 91; actors[0].homeX = 80; actors[0].homeZ = 81; actors[0].state = 'flee';
    const restored = habitatSandbox.restoreWildlifeHabitatRecords(actors, records, center);
    const duplicateRestoreCount = habitatSandbox.restoreWildlifeHabitatRecords(actors, records.concat([{ speciesIndex: 3, x: 30, z: 30, homeX: 30, homeZ: 30 }]), center);
    assert.equal(duplicateRestoreCount, 1);
    assert.equal(restored, 1);
    assert.equal(actors[0].group.position.x, 13.25); assert.equal(actors[0].group.position.z, 24.5);
    assert.equal(actors[0].homeX, 11); assert.equal(actors[0].homeZ, 22); assert.equal(actors[0].state, 'wander');
    assert.equal(actors[1].group.position.x, 5); assert.equal(actors[1].group.position.z, 6);
    assert.equal(actors[2].group.position.x, 0);
    checked++;
    console.log('Per-world wildlife habitat persistence tests passed: visible capture, unique-species restoration, transient-state reset and rare-species exclusion.');
  } catch (error) { fail('Wildlife habitat persistence tests failed: ' + error.message); }
}

if (!process.exitCode) console.log('AURORA source validation passed: ' + checked + ' inline script/import-map blocks checked; required interface and core-system markers present.');
