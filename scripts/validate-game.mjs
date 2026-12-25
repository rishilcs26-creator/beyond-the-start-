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
  'window.__auroraStartGame','function applyWorldBiome','function drawExpeditionAtlas','function isSpeciesEncountered','function addPlanetaryFauna','function isSpeciesNativeToBiome','function isFloraNativeToBiome','function captureWildlifeHabitatRecords','function restoreWildlifeHabitatRecords','function buildPlanetWildlifeLayout','function buildPlanetFloraLayout','function applyPlanetFloraLayout','updateFloraEncounterDiscovery','floraSpeciesNames','Sunveil Bloom','Emberroot','Glacial Lantern','Resonance Orchid','function updateRareFloraVisibility','rareFloraSeen','Crystalback','Prismwing','Mirebell','Aether Stag','Cinderling','Vesper Moth',
  'function landOnSelectedWorld','function updateUI','function animate','function formatPerformanceReadout','function updatePerformanceDiagnostics','function getNativeFaunaCallProfile','function getWildlifeCircadianActivity','function availableFieldWaypoints','auroraPerformancePanel',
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
    assert.match(validate({ planetData: { rareFloraSeen: true } }), /^$/);
    assert.match(validate({ planetData: { rareFloraSeen: 'yes' } }), /rare flora discovery flag is malformed/i);
    assert.match(validate({ planetData: { wildlifeHabitatRecords: [{ speciesIndex: 3, x: 101, z: 0, homeX: 0, homeZ: 0 }] } }), /wildlife habitat archive is malformed/i);
    assert.match(validate({ planetData: { wildlifeHabitatRecords: [{ speciesIndex: 3, x: 0, z: 0, homeX: 0, homeZ: 0 }, { speciesIndex: 3, x: 1, z: 1, homeX: 0, homeZ: 0 }] } }), /wildlife habitat archive is malformed/i);
    assert.match(validate({ planetData: { worldProfiles: { 0: { wildlifeHabitatRecords: [{ speciesIndex: 3, x: 0, z: 0, homeX: 0, homeZ: NaN }] } } } }), /planetary wildlife habitat archive is malformed/i);
    const fullFloraTimeline = Array.from({ length: 8 }, (_, speciesIndex) => ({ speciesIndex, firstSeenAt: new Date().toISOString(), localDay: 1, localHour: 7, x: 1.2, z: -2.4 }));
    assert.equal(validate({ planetData: { floraEncountered: [0,1,2,3,4,5,6,7], floraEncounterRecords: fullFloraTimeline } }), '');
    assert.match(validate({ planetData: { floraEncountered: [1, 1] } }), /flora encounter record is malformed/i);
    assert.match(validate({ planetData: { floraEncountered: [8] } }), /flora encounter record is malformed/i);
    assert.match(validate({ planetData: { floraEncounterRecords: [{ speciesIndex: 8, firstSeenAt: new Date().toISOString(), localDay: 1, localHour: 7, x: 0, z: 0 }] } }), /flora encounter timeline is malformed/i);
    assert.match(validate({ planetData: { floraEncounterRecords: [{ speciesIndex: 0, firstSeenAt: 'bad-date', localDay: 1, localHour: 7, x: 0, z: 0 }] } }), /flora encounter timeline is malformed/i);
    assert.equal(validate({ planetData: { floraRecords: [{ vitality: .8, moisture: .6 }] } }), '');
    assert.equal(validate({ planetData: { floraRecords: [{ x: 12, z: -14, vitality: .8, moisture: .6 }] } }), '');
    assert.match(validate({ planetData: { floraRecords: [{ x: 101, z: 0 }] } }), /flora habitat archive is malformed/i);
    assert.match(validate({ planetData: { floraRecords: [{ x: 0, z: '2' }] } }), /flora habitat archive is malformed/i);
    assert.match(validate({ planetData: { worldProfiles: { 0: { floraRecords: [{ x: 0, z: -101 }] } } } }), /planetary flora habitat archive is malformed/i);
    assert.match(validate({ planetData: { worldProfiles: { 0: { floraEncounterRecords: [{ speciesIndex: 2, firstSeenAt: new Date().toISOString(), localDay: 1, localHour: 25, x: 0, z: 0 }] } } } }), /planetary flora encounter timeline is malformed/i);
    checked++;
    console.log('Portable campaign validation tests passed: expanded eight-species flora archive and legacy/new position records.');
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
    assert.equal(native(6, 3), true);
    assert.equal(native(6, 2), false);
    assert.equal(native(7, 5), true);
    assert.equal(native(7, 0), false);
    assert.equal(native(8, 6), true);
    assert.equal(native(8, 2), false);
    assert.equal(native(0, 8), true);
    checked++;
    console.log('Biome-native species distribution tests passed: 7 habitat cases.');
  } catch (error) {
    fail('Biome-native species distribution tests failed: ' + error.message);
  }
}


const floraMapStart = html.indexOf('const nativeFloraBiomes=');
const floraMapEnd = html.indexOf('function applyWorldBiome', floraMapStart);
if (floraMapStart < 0 || floraMapEnd < 0) fail('Native flora biome distribution could not be isolated for tests.');
else {
  const floraSource = html.slice(floraMapStart, floraMapEnd) + ';globalThis.isFloraNativeToBiome = isFloraNativeToBiome;';
  const floraSandbox = {};
  try {
    runInNewContext(floraSource, floraSandbox, { timeout: 1000 });
    const native = floraSandbox.isFloraNativeToBiome;
    assert.equal(native(0, 9), true);
    assert.equal(native(1, 2), true);
    assert.equal(native(1, 1), false);
    assert.equal(native(2, 6), true);
    assert.equal(native(2, 8), false);
    assert.equal(native(3, 9), true);
    assert.equal(native(3, 4), false);
    assert.equal(native(4, 3), true);
    assert.equal(native(4, 2), false);
    assert.equal(native(5, 5), true);
    assert.equal(native(5, 1), false);
    assert.equal(native(6, 6), true);
    assert.equal(native(6, 2), false);
    assert.equal(native(7, 3), true);
    assert.equal(native(7, 2), false);
    checked++;
    console.log('Biome-native flora distribution tests passed: 13 habitat cases.');
  } catch (error) {
    fail('Biome-native flora distribution tests failed: ' + error.message);
  }
}


const floraDiscoveryStart = html.indexOf('let floraEncounterCheckAt=0;');
const floraDiscoveryEnd = html.indexOf('const planetWorldDefaults', floraDiscoveryStart);
if (floraDiscoveryStart < 0 || floraDiscoveryEnd < 0) fail('Flora encounter discovery routine could not be isolated for tests.');
else {
  const floraDiscoverySource = html.slice(floraDiscoveryStart, floraDiscoveryEnd) + ';globalThis.updateFloraEncounterDiscovery = updateFloraEncounterDiscovery;';
  const makeFloraSandbox = ({ visible = true, plantX = 2, plantZ = 1, playerX = 0, playerZ = 0, crew = null, area = 'PLANET SURFACE' } = {}) => {
    const memories = [];
    const sandbox = {
      currentArea: area,
      planetData: { floraEncountered: [], floraEncounterRecords: [] },
      alienPlants: [{ species: 1, group: { visible, position: { x: plantX, z: plantZ } } }],
      playerAvatar: { position: { x: playerX, z: playerZ } },
      awayTeam: crew === null ? [{ role: 'XENOECOLOGIST', model: { visible: false, position: { x: 100, z: 100 } } }] : crew,
      planetDayCycle: { phase: .5, cycles: 2 },
      surfaceCenter: { x: 0, z: 0 },
      floraSpeciesNames: ['Lumen Fern','Crystal Spire','Mireleaf','Skyseed Bloom'],
      rememberCrew: (...args) => memories.push(args),
      updateUI: () => { sandbox.saveCalls = (sandbox.saveCalls || 0) + 1; }
    };
    runInNewContext(floraDiscoverySource, sandbox, { timeout: 1000 });
    sandbox.memories = memories;
    return sandbox;
  };
  try {
    const nearby = makeFloraSandbox({ crew: [{ role: 'XENOECOLOGIST', model: { visible: false, position: { x: 30, z: 30 } } }] });
    nearby.updateFloraEncounterDiscovery(1);
    nearby.updateFloraEncounterDiscovery(2);
    nearby.updateFloraEncounterDiscovery(3);
    assert.deepEqual(Array.from(nearby.planetData.floraEncountered), [1]);
    assert.equal(nearby.planetData.floraEncounterRecords.length, 1);
    assert.equal(nearby.saveCalls, 1);

    const noCrew = makeFloraSandbox({ crew: [] });
    noCrew.updateFloraEncounterDiscovery(1);
    assert.deepEqual(Array.from(noCrew.planetData.floraEncountered), [1]);
    assert.equal(noCrew.memories.length, 0);
    assert.equal(noCrew.saveCalls, 1);

    const hidden = makeFloraSandbox({ visible: false });
    hidden.updateFloraEncounterDiscovery(1);
    assert.equal(hidden.planetData.floraEncountered.length, 0);

    const distant = makeFloraSandbox({ plantX: 22, plantZ: 18 });
    assert.equal(distant.awayTeam[0].model.visible, false, 'The distant-player fixture must keep the ecologist out of observation range.');
    distant.updateFloraEncounterDiscovery(1);
    assert.equal(distant.planetData.floraEncountered.length, 0);

    const crewNear = makeFloraSandbox({ playerX: 22, playerZ: 18, crew: [{ model: { visible: true, position: { x: 2, z: 1 } } }] });
    crewNear.updateFloraEncounterDiscovery(1);
    assert.deepEqual(Array.from(crewNear.planetData.floraEncountered), [1]);

    const aboard = makeFloraSandbox({ area: 'CREW CORRIDOR' });
    aboard.updateFloraEncounterDiscovery(1);
    assert.equal(aboard.planetData.floraEncountered.length, 0);
    checked++;
    console.log('Flora encounter discovery tests passed: proximity, deduplication, hidden habitat, crew observation and area gating.');
  } catch (error) {
    fail('Flora encounter discovery tests failed: ' + (error.stack || error.message));
  }
}

const habitatHelperStart = html.indexOf('function buildPlanetWildlifeLayout(');
const habitatHelperEnd = html.indexOf('function applyWorldProfileRuntimeState', habitatHelperStart);
if (habitatHelperStart < 0 || habitatHelperEnd < 0) fail('Wildlife habitat persistence helpers could not be isolated for tests.');
else {
  const habitatSource = html.slice(habitatHelperStart, habitatHelperEnd) + ';globalThis.buildPlanetWildlifeLayout=buildPlanetWildlifeLayout;globalThis.captureWildlifeHabitatRecords=captureWildlifeHabitatRecords;globalThis.restoreWildlifeHabitatRecords=restoreWildlifeHabitatRecords;';
  const habitatSandbox = {};
  try {
    runInNewContext(habitatSource, habitatSandbox, { timeout: 1000 });
    const center = { x: 10, z: 20 };
    const actors = [
      { speciesIndex: 3, rare: false, spawnX: 11, spawnZ: 22, homeX: 11, homeZ: 22, group: { visible: true, position: { x: 13.25, z: 24.5 } }, state: 'graze', stateUntil: 50 },
      { speciesIndex: 4, rare: false, spawnX: 5, spawnZ: 6, homeX: 5, homeZ: 6, group: { visible: false, position: { x: 7, z: 8 } }, state: 'wander', stateUntil: 0 },
      { speciesIndex: 99, rare: true, spawnX: 0, spawnZ: 0, homeX: 0, homeZ: 0, group: { visible: true, position: { x: 0, z: 0 } }, state: 'rest', stateUntil: 0 }
    ];
    const layout = habitatSandbox.buildPlanetWildlifeLayout(actors, 4, center);
    const repeatedLayout = habitatSandbox.buildPlanetWildlifeLayout(actors, 4, center);
    const otherWorldLayout = habitatSandbox.buildPlanetWildlifeLayout(actors, 5, center);
    assert.deepEqual(JSON.parse(JSON.stringify(layout)), JSON.parse(JSON.stringify(repeatedLayout)));
    assert.notDeepEqual(JSON.parse(JSON.stringify(layout)), JSON.parse(JSON.stringify(otherWorldLayout)));
    assert.equal(layout[2].x, -10); // rare actor remains at its current world-relative anchor
    assert.equal(layout[2].z, -20);
    const records = habitatSandbox.captureWildlifeHabitatRecords(actors, center);
    assert.deepEqual(JSON.parse(JSON.stringify(records)), [{ speciesIndex: 3, x: 3.25, z: 4.5, homeX: 1, homeZ: 2 }]);
    actors[0].group.position.x = 90; actors[0].group.position.z = 91; actors[0].homeX = 80; actors[0].homeZ = 81; actors[0].state = 'flee';
    const restored = habitatSandbox.restoreWildlifeHabitatRecords(actors, records, center, 4);
    const duplicateRestoreCount = habitatSandbox.restoreWildlifeHabitatRecords(actors, records.concat([{ speciesIndex: 3, x: 30, z: 30, homeX: 30, homeZ: 30 }]), center, 4);
    assert.equal(duplicateRestoreCount, 1);
    assert.equal(restored, 1);
    assert.equal(actors[0].group.position.x, 13.25); assert.equal(actors[0].group.position.z, 24.5);
    assert.equal(actors[0].homeX, 11); assert.equal(actors[0].homeZ, 22); assert.equal(actors[0].state, 'wander');
    assert.equal(actors[1].group.position.x, center.x + layout[1].x); assert.equal(actors[1].group.position.z, center.z + layout[1].z);
    assert.equal(actors[2].group.position.x, 0);
    checked++;
    console.log('Per-world wildlife habitat tests passed: deterministic new-world placement, saved home-range restore, transient-state reset and rare-species exclusion.');
  } catch (error) { fail('Wildlife habitat persistence tests failed: ' + error.message); }
}

const hiddenFloraGuards = [
  "for(const plant of alienPlants){if(!plant.group.visible)continue;const d=Math.hypot(plant.group.position.x-petGroup.position.x",
  "for(const plant of alienPlants){if(!plant.group.visible)continue;const pd=Math.hypot(plant.group.position.x-animal.group.position.x,plant.group.position.z-animal.group.position.z),cover=",
  "for(const plant of alienPlants){if(!plant.group.visible)continue;const pd=Math.hypot(plant.group.position.x-animal.group.position.x,plant.group.position.z-animal.group.position.z);if(pd<3.2",
  "for(let i=0;i<alienPlants.length;i++){const target=alienPlants[i];if(!target.group.visible)continue;const key='flora-'+i;if(petState.wonderMoments"
];
for (const guard of hiddenFloraGuards) if (!html.includes(guard)) fail('A flora interaction loop is missing its native-visibility guard: ' + guard.slice(0, 90));
else checked++;


const waypointStart = html.indexOf('function availableFieldWaypoints(){');
const waypointEnd = html.indexOf('restoreSavedFieldWaypoint();', waypointStart);
if (waypointStart < 0 || waypointEnd < 0) fail('Field waypoint discovery helper could not be isolated for tests.');
else {
  const waypointSource = html.slice(waypointStart, waypointEnd) + ';globalThis.availableFieldWaypoints = availableFieldWaypoints;';
  const waypointSandbox = {
    surfaceCenter: { x: 0, z: 0 },
    shuttle: { position: { x: 1, z: 1 } },
    oasisX: 80, oasisZ: 80,
    resonanceSite: { position: { x: 70, z: 70 } },
    planetData: {},
    playerAvatar: { position: { x: 0, z: 0 } },
    wildlifeActors: [
      { seen: false, lifeName: 'Known Nearby Fauna', group: { visible: true, position: { x: 2, z: 2 } } },
      { seen: true, lifeName: 'Hidden Fauna', group: { visible: false, position: { x: 3, z: 3 } } }
    ],
    alienPlants: [
      { species: 1, group: { visible: true, position: { x: 4, z: 1 } } },
      { species: 2, group: { visible: false, position: { x: 5, z: 1 } } },
      { species: 3, group: { visible: true, position: { x: 22, z: 22 } } }
    ],
    floraSpeciesNames: ['Lumen Fern','Crystal Spire','Mireleaf','Skyseed Bloom'],
    escapeJournalText: value => value
  };
  try {
    runInNewContext(waypointSource, waypointSandbox, { timeout: 1000 });
    const ids = waypointSandbox.availableFieldWaypoints().map(place => place.id);
    assert.ok(ids.includes('flora-0'));
    assert.ok(!ids.includes('flora-1'));
    assert.ok(!ids.includes('flora-2'));
    assert.ok(ids.includes('wildlife-0'));
    assert.ok(!ids.includes('wildlife-1'));
    checked++;
    console.log('Field Atlas waypoint tests passed: nearby native flora/fauna shown; hidden and distant life excluded.');
  } catch (error) {
    fail('Field Atlas waypoint tests failed: ' + error.message);
  }
}


const callProfileStart = html.indexOf('const nativeFaunaCallProfiles=');
const callProfileEnd = html.indexOf('function applyWorldBiome', callProfileStart);
if (callProfileStart < 0 || callProfileEnd < 0) fail('Native fauna call profiles could not be isolated for tests.');
else {
  const callSource = html.slice(callProfileStart, callProfileEnd) + ';globalThis.getNativeFaunaCallProfile = getNativeFaunaCallProfile;';
  const callSandbox = {};
  try {
    runInNewContext(callSource, callSandbox, { timeout: 1000 });
    const getProfile = callSandbox.getNativeFaunaCallProfile;
    const crystalback = getProfile(3), prismwing = getProfile(4), mirebell = getProfile(5), aetherStag = getProfile(6), cinderling = getProfile(7), vesperMoth = getProfile(8);
    for (const profile of [crystalback, prismwing, mirebell, aetherStag, cinderling, vesperMoth]) {
      for (const type of ['alarm','family','forage','recognition','social']) assert.equal(profile[type].length, 2);
      assert.ok(profile.spacing > 0 && profile.duration > 0);
    }
    assert.equal(crystalback.wave, 'triangle');
    assert.ok(prismwing.recognition[0] > crystalback.recognition[0]);
    assert.ok(prismwing.spacing < crystalback.spacing);
    assert.ok(mirebell.duration > prismwing.duration);
    assert.equal(aetherStag.wave, 'sine');
    assert.equal(cinderling.wave, 'triangle');
    assert.ok(vesperMoth.spacing < prismwing.spacing);
    assert.ok(aetherStag.duration > vesperMoth.duration);
    assert.equal(getProfile(0), null);
    checked++;
    console.log('Native fauna call-profile tests passed: six species, five call contexts and distinct acoustic envelopes.');
  } catch (error) {
    fail('Native fauna call-profile tests failed: ' + error.message);
  }
}


const unguardedFaunaPeers = [
  'if(peer===animal||peer.rare||peer.groupId!==animal.groupId)continue;',
  'if(peer===animal||peer.rare)continue;'
];
for (const pattern of unguardedFaunaPeers) if (html.includes(pattern)) fail('A hidden-fauna social loop is missing its visibility guard.');
if (!html.includes('if(peer===animal||peer.rare||!peer.group.visible||peer.groupId!==animal.groupId)continue;')) fail('Same-group wildlife peer loop lacks native visibility gating.');
if (!html.includes('if(peer===animal||peer.rare||!peer.group.visible)continue;')) fail('Cross-group wildlife communication lacks native visibility gating.');


const performanceHelperStart = html.indexOf('function formatPerformanceReadout(');
const performanceHelperEnd = html.indexOf('function updatePerformanceDiagnostics', performanceHelperStart);
if (performanceHelperStart < 0 || performanceHelperEnd < 0) fail('Performance readout helper could not be isolated for tests.');
else {
  const performanceSandbox = {};
  try {
    const helper = html.slice(performanceHelperStart, performanceHelperEnd) + ';globalThis.formatPerformanceReadout=formatPerformanceReadout;';
    runInNewContext(helper, performanceSandbox, { timeout: 1000 });
    const output = performanceSandbox.formatPerformanceReadout({ fps: 59.6, frameMs: 16.72, scale: 1.1, calls: 42, triangles: 12000, geometries: 24, textures: 12 });
    assert.ok(output.includes('60 FPS · 16.7 ms'));
    assert.ok(output.includes('RENDER SCALE 1.10x'));
    assert.ok(output.includes('42 DRAW CALLS'));
    assert.ok(output.includes('12,000 TRIANGLES'));
    assert.ok(output.includes('24 GEOMETRIES · 12 TEXTURES'));
    const bounded = performanceSandbox.formatPerformanceReadout({ fps: -4, frameMs: -1, scale: 0, calls: -3, triangles: -9, geometries: -2, textures: -1 });
    assert.ok(bounded.includes('0 FPS · 0.0 ms'));
    assert.ok(bounded.includes('0 DRAW CALLS · 0 TRIANGLES'));
    checked++;
    console.log('Live performance diagnostics formatting tests passed: FPS/frame time, render scale, GPU counters and invalid-value bounds.');
  } catch (error) { fail('Performance diagnostics tests failed: ' + error.message); }
}

const faunaFactoryStart = html.indexOf('function addPlanetaryFauna(spec){');
const faunaFactoryEnd = html.indexOf("addPlanetaryFauna({index:3", faunaFactoryStart);
if (faunaFactoryStart < 0 || faunaFactoryEnd < 0) fail('Native fauna model factory could not be isolated for tests.');
else {
  const faunaSource = html.slice(faunaFactoryStart, faunaFactoryEnd) + ';globalThis.addPlanetaryFauna=addPlanetaryFauna;';
  class MockGroup {
    constructor() { this.children=[]; this.position={x:0,y:0,z:0,set(x,y,z){this.x=x;this.y=y;this.z=z;}}; this.scale={setScalar(value){this.value=value;}}; }
    add(child) { this.children.push(child); }
  }
  const Geometry = class { constructor(...args) { this.args=args; } };
  const Material = class { constructor(options={}) { Object.assign(this,options); } };
  const faunaSandbox = {
    THREE: { Group: MockGroup, SphereGeometry:Geometry, ConeGeometry:Geometry, CylinderGeometry:Geometry, PlaneGeometry:Geometry, CapsuleGeometry:Geometry, IcosahedronGeometry:Geometry, MeshStandardMaterial:Material, MeshBasicMaterial:Material, DoubleSide:2 },
    mat: (color,roughness,metalness)=>({color,roughness,metalness}),
    prop: (group,geometry,material,x,y,z,scale=[1,1,1])=>{const mesh={geometry,material,position:{x,y,z},rotation:{x:0,y:0,z:0},scale:{x:scale[0],y:scale[1],z:scale[2]}};group.children.push(mesh);return mesh;},
    surfaceCenter:{x:0,z:0}, planetSurface:{add(){}}, wildlifeActors:[]
  };
  try {
    runInNewContext(faunaSource, faunaSandbox, { timeout: 1000 });
    const common={shell:0x667788,glow:0xaabbcc,bodyGeometry:{},bodyScale:[1,1,1],headRadius:.15,tailGeometry:{},offsetX:1,offsetZ:2,phase:1,boldness:.5,curiosity:.7,temperament:'gentle',peerAffinity:.6,routine:.5,graze:.5,rest:.5,pollination:.5,forage:[.5,.5,.5,.5],hunger:.4,thirst:.4,shelter:.5,scan:.1,social:'test'};
    const cases=[
      {index:6,kind:'aetherstag',name:'Aether Stag',legs:4,crystals:4,wings:0},
      {index:7,kind:'cinderling',name:'Cinderling',legs:4,crystals:5,wings:0},
      {index:8,kind:'vespermoth',name:'Vesper Moth',legs:2,crystals:2,wings:2}
    ];
    for (const spec of cases) {
      const actor=faunaSandbox.addPlanetaryFauna({...common,...spec});
      assert.equal(actor.speciesIndex,spec.index);
      assert.equal(actor.lifeName,spec.name);
      assert.equal(actor.legs.length,spec.legs);
      assert.equal(actor.crystals.length,spec.crystals);
      assert.equal(actor.wings.length,spec.wings);
      assert.ok(Number.isFinite(actor.spawnX)&&Number.isFinite(actor.spawnZ));
    }
    checked++;
    console.log('Native fauna model-construction tests passed: Aether Stag, Cinderling and Vesper Moth anatomy and actor registration.');
  } catch (error) { fail('Native fauna model-construction tests failed: ' + error.message); }
}

const floraCatalogStart = html.indexOf("const floraSpeciesNames=");
const floraCatalogEnd = html.indexOf("const plantStemMat", floraCatalogStart);
if (floraCatalogStart < 0 || floraCatalogEnd < 0) fail('Native flora species catalog could not be isolated for tests.');
else {
  const catalogSource = html.slice(floraCatalogStart, floraCatalogEnd) + ';globalThis.floraSpeciesNames=floraSpeciesNames;';
  const catalogSandbox = {};
  try {
    runInNewContext(catalogSource, catalogSandbox, { timeout: 1000 });
    assert.deepEqual(Array.from(catalogSandbox.floraSpeciesNames), ['Lumen Fern','Crystal Spire','Mireleaf','Skyseed Bloom','Sunveil Bloom','Emberroot','Glacial Lantern','Resonance Orchid']);
    assert.ok(html.includes('const species=i%7,leafCount=[3,4,5,4,4,5,3][species]'));
    assert.ok(html.includes('species===4?new THREE.DodecahedronGeometry'));
    assert.ok(html.includes('species===5?new THREE.ConeGeometry'));
    assert.ok(html.includes('species===6?new THREE.OctahedronGeometry'));
    assert.ok(html.includes('species:7,rare:true'));
    assert.ok(html.includes('function updateRareFloraVisibility'));
    assert.ok(html.includes('plant.rare||!!planetData.ancientEchoHeard'));
    assert.ok(html.includes('plantLeafMats[(species+j)%plantLeafMats.length]'));
    assert.ok(html.includes('foragePreference:[[.92,.35,.55,.28,.82,.2,.65]'));
    checked++;
    console.log('Native flora catalog tests passed: eight named species with distinct seed-pod silhouettes.');
  } catch (error) { fail('Native flora catalog tests failed: ' + error.message); }
}

const rareFloraHelperStart = html.indexOf('function updateRareFloraVisibility(');
const rareFloraHelperEnd = html.indexOf('let floraEncounterCheckAt', rareFloraHelperStart);
if (rareFloraHelperStart < 0 || rareFloraHelperEnd < 0) fail('Rare flora visibility helper could not be isolated for tests.');
else {
  const rareSandbox = {
    planetData: { ancientEchoHeard: false, currentWorldIndex: 0 },
    alienPlants: [{ rare: true, species: 7, group: { visible: false } }, { rare: false, species: 0, group: { visible: true } }],
    isFloraNativeToBiome: (species, biome) => species === 7 && [0,3,6,9].includes(biome)
  };
  try {
    const helper = html.slice(rareFloraHelperStart, rareFloraHelperEnd) + ';globalThis.updateRareFloraVisibility=updateRareFloraVisibility;';
    runInNewContext(helper, rareSandbox, { timeout: 1000 });
    rareSandbox.updateRareFloraVisibility(0);
    assert.equal(rareSandbox.alienPlants[0].group.visible, false);
    rareSandbox.planetData.ancientEchoHeard = true;
    rareSandbox.updateRareFloraVisibility(0);
    assert.equal(rareSandbox.alienPlants[0].group.visible, true);
    rareSandbox.updateRareFloraVisibility(2);
    assert.equal(rareSandbox.alienPlants[0].group.visible, false);
    rareSandbox.updateRareFloraVisibility(9);
    assert.equal(rareSandbox.alienPlants[0].group.visible, true);
    assert.equal(rareSandbox.alienPlants[1].group.visible, true);
    checked++;
    console.log('Rare Resonance Orchid tests passed: signal unlock, native-biome gating and ordinary-flora preservation.');
  } catch (error) { fail('Rare flora visibility tests failed: ' + error.message); }
}

const floraLayoutStart = html.indexOf('function buildPlanetFloraLayout(');
const floraLayoutEnd = html.indexOf('function applyPlanetFloraLayout', floraLayoutStart);
if (floraLayoutStart < 0 || floraLayoutEnd < 0) fail('Planet-specific flora layout helper could not be isolated for tests.');
else {
  const layoutSandbox = {};
  try {
    const helper = html.slice(floraLayoutStart, floraLayoutEnd) + ';globalThis.buildPlanetFloraLayout=buildPlanetFloraLayout;';
    runInNewContext(helper, layoutSandbox, { timeout: 1000 });
    const actors = [{ spawnX:-2, spawnZ:-4, rare:false },{ spawnX:3, spawnZ:-6, rare:false },{ spawnX:-5, spawnZ:-23, rare:true }];
    const first = layoutSandbox.buildPlanetFloraLayout(actors, 12, null);
    const repeat = layoutSandbox.buildPlanetFloraLayout(actors, 12, null);
    const otherWorld = layoutSandbox.buildPlanetFloraLayout(actors, 13, null);
    assert.deepEqual(JSON.parse(JSON.stringify(first)), JSON.parse(JSON.stringify(repeat)));
    assert.notDeepEqual(JSON.parse(JSON.stringify(first)), JSON.parse(JSON.stringify(otherWorld)));
    assert.equal(first[2].x, -5);
    assert.equal(first[2].z, -23);
    const saved = first.map(point=>({x:point.x,z:point.z}));
    assert.deepEqual(JSON.parse(JSON.stringify(layoutSandbox.buildPlanetFloraLayout(actors, 4, saved))), JSON.parse(JSON.stringify(saved)));
    const movedRare = saved.map((point,index)=>index===2?{x:30,z:30}:point);
    assert.deepEqual(JSON.parse(JSON.stringify(layoutSandbox.buildPlanetFloraLayout(actors, 4, movedRare)[2])), { x:-5, z:-23 });
    assert.ok(first.every(point=>Number.isFinite(point.x)&&Number.isFinite(point.z)&&Math.abs(point.x)<=100&&Math.abs(point.z)<=100));
    checked++;
    console.log('Planet-specific flora layout tests passed: deterministic per-world scatter, distinct worlds, rare anchor and saved-layout restoration.');
  } catch (error) { fail('Planet-specific flora layout tests failed: ' + error.message); }
}

const circadianStart = html.indexOf('const wildlifeCircadianProfiles=');
const circadianEnd = html.indexOf('const nativeSpeciesBiomes=', circadianStart);
if (circadianStart < 0 || circadianEnd < 0) fail('Wildlife circadian profiles could not be isolated for tests.');
else {
  const circadianSandbox = {};
  try {
    const source = html.slice(circadianStart, circadianEnd) + ';globalThis.getWildlifeCircadianActivity=getWildlifeCircadianActivity;';
    runInNewContext(source, circadianSandbox, { timeout: 1000 });
    const day = circadianSandbox.getWildlifeCircadianActivity(6, .25);
    const night = circadianSandbox.getWildlifeCircadianActivity(8, .75);
    const twilight = circadianSandbox.getWildlifeCircadianActivity(7, 0);
    const duskGrazer = circadianSandbox.getWildlifeCircadianActivity(5, 0);
    assert.ok(day > .95);
    assert.ok(night > .95);
    assert.ok(twilight > .95);
    assert.ok(duskGrazer > .95);
    assert.ok(circadianSandbox.getWildlifeCircadianActivity(8, .25) < .4);
    assert.ok(circadianSandbox.getWildlifeCircadianActivity(6, .75) < .4);
    checked++;
    console.log('Wildlife circadian rhythm tests passed: diurnal, nocturnal and crepuscular activity windows.');
  } catch (error) { fail('Wildlife circadian rhythm tests failed: ' + error.message); }
}

if (!process.exitCode) console.log('AURORA source validation passed: ' + checked + ' inline script/import-map blocks checked; required interface and core-system markers present.');
