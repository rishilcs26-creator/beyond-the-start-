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
  'window.__auroraStartGame','function applyWorldBiome','function drawExpeditionAtlas',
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
    checked++;
    console.log('Portable campaign validation tests passed: 10 valid/invalid cases.');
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

const petChoiceStart = html.indexOf('function applyImportedPetChoice(');
const petChoiceEnd = html.indexOf('function importPortableCampaign', petChoiceStart);
if (petChoiceStart < 0 || petChoiceEnd < 0) fail('Portable companion preference transaction helpers could not be isolated.');
else {
  const helperSource = html.slice(petChoiceStart, petChoiceEnd) + ';globalThis.applyImportedPetChoice = applyImportedPetChoice;globalThis.rollbackImportedPetChoice = rollbackImportedPetChoice;';
  const makeStorage = initial => {
    const values = new Map(Object.entries(initial || {}));
    return { getItem: key => values.has(key) ? values.get(key) : null, setItem: (key, value) => values.set(key, String(value)), removeItem: key => values.delete(key), values };
  };
  try {
    const sandbox = {};
    runInNewContext(helperSource, sandbox, { timeout: 1000 });
    for (const kind of ['glider', 'mossback', 'sprout']) {
      const storage = makeStorage({ 'aurora-pet-choice': 'glider' });
      const transaction = sandbox.applyImportedPetChoice({ planetData: { playerPet: { kind } } }, storage);
      assert.equal(storage.getItem('aurora-pet-choice'), kind);
      assert.equal(transaction.changed, true);
      sandbox.rollbackImportedPetChoice(transaction, storage);
      assert.equal(storage.getItem('aurora-pet-choice'), 'glider');
    }
    const legacyStorage = makeStorage({ 'aurora-pet-choice': 'mossback' });
    const legacyTransaction = sandbox.applyImportedPetChoice({ playerName: 'Legacy' }, legacyStorage);
    assert.equal(legacyTransaction.changed, false);
    assert.equal(legacyStorage.getItem('aurora-pet-choice'), 'mossback');
    const emptyStorage = makeStorage();
    const emptyTransaction = sandbox.applyImportedPetChoice({ planetData: { playerPet: { kind: 'sprout' } } }, emptyStorage);
    sandbox.rollbackImportedPetChoice(emptyTransaction, emptyStorage);
    assert.equal(emptyStorage.getItem('aurora-pet-choice'), null);
    assert.throws(() => sandbox.applyImportedPetChoice({ planetData: { playerPet: { kind: 'unknown' } } }, makeStorage()), /unsupported/i);
    const quotaStorage = makeStorage({ 'aurora-pet-choice': 'mossback' });
    const originalSet = quotaStorage.setItem;
    quotaStorage.setItem = (key, value) => { if (key === 'aurora-pet-choice' && value === 'sprout') throw new Error('simulated storage quota failure'); originalSet(key, value); };
    assert.throws(() => sandbox.applyImportedPetChoice({ planetData: { playerPet: { kind: 'sprout' } } }, quotaStorage), /quota failure/i);
    assert.equal(quotaStorage.getItem('aurora-pet-choice'), 'mossback');
    const verifyStorage = makeStorage({ 'aurora-pet-choice': 'glider' });
    const verifyGet = verifyStorage.getItem;
    verifyStorage.getItem = key => key === 'aurora-pet-choice' ? 'glider' : verifyGet(key);
    assert.throws(() => sandbox.applyImportedPetChoice({ planetData: { playerPet: { kind: 'sprout' } } }, verifyStorage), /read-back verification/i);
    assert.equal(verifyStorage.getItem('aurora-pet-choice'), 'glider');
    checked++;
    console.log('Portable companion preference transaction tests passed: 10 valid/legacy/rollback/failure cases.');
  } catch (error) {
    fail('Portable companion preference transaction tests failed: ' + error.message);
  }
}


if (!process.exitCode) console.log('AURORA source validation passed: ' + checked + ' inline script/import-map blocks checked; required interface and core-system markers present.');
