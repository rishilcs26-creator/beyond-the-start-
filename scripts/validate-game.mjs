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
  'window.__auroraStartGame','function applyWorldBiome','function drawExpeditionAtlas','function isSpeciesEncountered','function addPlanetaryFauna','function isSpeciesNativeToBiome','function isFloraNativeToBiome','function getNativeFaunaCallProfile','function findVisibleNocturnalPollinationTarget','function getFaunaDailyActivityMultiplier','function getFaunaGaitActivityMultiplier','function getFaunaDailyRoutineWeights','function findFaunaForageTarget','function getFloraRecoveryDelta','function getForageSignalFollowDuration','function availableFieldWaypoints','updateFloraEncounterDiscovery','floraSpeciesNames','Crystalback','Prismwing','Mirebell',
  'function landOnSelectedWorld','function updateUI','function animate','function getAuroraOrientationMode','function syncAuroraOrientation','visualViewport?.addEventListener',
  'function exportPortableCampaign','function importPortableCampaign',
  'function applyTouchControlPreferences','webglcontextlost'
];
for (const feature of requiredFeatures) if (!html.includes(feature)) fail('Required game system marker is missing: ' + feature);


const petStateDeclarationIndex = html.indexOf('const petState={');
const planetDataDeclarationIndex = html.indexOf('let planetData={');
if (planetDataDeclarationIndex < 0 || petStateDeclarationIndex < 0 || planetDataDeclarationIndex > petStateDeclarationIndex) fail('planetData must be initialized before companion state reads it.');
if (!html.includes("status.textContent='STARTUP ERROR'") || !html.includes("document.body.dataset.startupState='error'")) fail('Startup failures must be reflected in the expedition status HUD.');
if (!html.includes('viewport-fit=cover') || !html.includes('#bootError{inset:auto 50%')) fail('Compact landscape safe-area and startup-error layout rules are missing.');
if (!html.includes('#areaLabel{top:42px') || !html.includes('#settingsButton{position:fixed;top:auto')) fail('Compact landscape header/settings layout safeguards are missing.');
if (!html.includes('transform:translate(-50%,50%);width:min(520px')) fail('Compact landscape error banner must remain horizontally centered away from touch controls.');
if (!html.includes("intro.classList.add('is-dismissed')") || !html.includes("html.aurora-landscape #intro.is-dismissed{display:none!important}")) fail('The companion intro modal must remain dismissible in landscape orientation.');
if (!html.includes("z-index:13;display:none;") || !html.includes("petHud.style.display='flex'")) fail('The companion HUD must stay hidden behind first-companion selection and appear after launch.');
if (!html.includes('max-height:calc(100dvh - env(safe-area-inset-top)') || !html.includes('overflow-y:auto;overscroll-behavior:contain;touch-action:pan-y')) fail('The companion selection modal must fit and scroll within mobile safe areas.');
if (!html.includes('.introbox #start{position:sticky;bottom:0;z-index:1')) fail('The companion launch action must remain reachable at the bottom of a scrolling modal.');
const clockDeclaration = html.indexOf('const clock=new THREE.Clock()');
const visibilityListener = html.indexOf("document.addEventListener('visibilitychange'");
const visibilityClockRead = html.indexOf('clock.oldTime=performance.now()', visibilityListener);
if (clockDeclaration < 0 || visibilityListener < 0 || visibilityClockRead < 0 || clockDeclaration > visibilityClockRead) fail('The animation clock must be initialized before visibility lifecycle callbacks can access it.');
if (!html.includes('let lastFrameTime=0,lastCollisionCheck=0,lastHintCheck=0,lastWildlifeSave=0,renderPerfWindow=0,renderPerfFrames=0;')) fail('Frame lifecycle counters must be initialized before early graphics and visibility callbacks.');
const nestEggAnimation=html.indexOf("for(let i=0;i<nestEggs.length;i++){nestEggs[i].material.emissiveIntensity=.12+");
const animateFunction=html.indexOf('function animate(frameNow=performance.now())');
const animationElapsed=html.indexOf('const elapsed=clock.elapsedTime;',animateFunction);
const nestEggConstruction=html.indexOf('const nestEggs=[];');
if(animateFunction<0||animationElapsed<animateFunction||nestEggAnimation<animationElapsed||html.indexOf('Math.sin(elapsed*1.7+i)',nestEggAnimation)<0) fail('Nest egg animation must run inside animate() after elapsed is initialized.');
if(html.slice(nestEggConstruction,html.indexOf('familyNest.position.set',nestEggConstruction)).includes('Math.sin(elapsed')) fail('Nest construction must not read the animation-only elapsed variable.');



let checked = 0, modules = 0;

const orientationStart = html.indexOf('function getAuroraOrientationMode(');
const orientationEnd = html.indexOf('function syncAuroraOrientation(', orientationStart);
if (orientationStart < 0 || orientationEnd < 0) fail('Mobile orientation helper could not be isolated for tests.');
else {
  const orientationSource = html.slice(orientationStart, orientationEnd) + ';globalThis.getAuroraOrientationMode=getAuroraOrientationMode;';
  const orientationSandbox = {};
  try {
    runInNewContext(orientationSource, orientationSandbox, { timeout: 1000 });
    const mode = orientationSandbox.getAuroraOrientationMode;
    assert.equal(mode(844, 390, false, '', undefined), 'landscape', 'A landscape viewport must clear the rotate notice.');
    assert.equal(mode(390, 844, false, '', undefined), 'portrait', 'A portrait viewport must retain the rotate notice.');
    assert.equal(mode(390, 844, true, '', undefined), 'landscape', 'A positive landscape media-query signal must override stale viewport dimensions.');
    assert.equal(mode(390, 844, false, 'landscape-primary', undefined), 'landscape', 'The Screen Orientation API must be honoured.');
    assert.equal(mode(390, 844, false, '', 90), 'landscape', 'The legacy iOS orientation signal must be honoured.');
    assert.equal(mode(844, 390, false, 'portrait-primary', 0), 'landscape', 'A genuinely wide viewport must remain landscape.');
    assert.equal(mode(NaN, Infinity, false, '', undefined), 'portrait', 'Invalid viewport dimensions must safely fall back to portrait.');
    assert.ok(html.includes('html.aurora-landscape #rotateNotice{display:none!important}'), 'Landscape CSS must forcibly hide the rotate notice.');
    assert.ok(html.includes('html.aurora-landscape #intro{display:grid!important}'), 'A stale portrait media query must not hide the landscape start screen.');
    assert.ok(html.includes('window.visualViewport?.addEventListener'), 'Visual viewport changes must trigger orientation re-evaluation.');
    checked++;
    console.log('Mobile orientation tests passed: viewport, media-query, Screen Orientation, legacy iOS and visual viewport cases.');
  } catch (error) {
    fail('Mobile orientation tests failed: ' + (error.stack || error.message));
  }
}

const tags = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
if (!tags.length) fail('No inline script blocks were found.');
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
    assert.equal(validate({ planetData: { floraEncountered: [0, 3], floraEncounterRecords: [{ speciesIndex: 3, firstSeenAt: new Date().toISOString(), localDay: 1, localHour: 7, x: 1.2, z: -2.4 }] } }), '');
    assert.match(validate({ planetData: { floraEncountered: [1, 1] } }), /flora encounter record is malformed/i);
    assert.match(validate({ planetData: { floraEncountered: [4] } }), /flora encounter record is malformed/i);
    assert.match(validate({ planetData: { floraEncounterRecords: [{ speciesIndex: 0, firstSeenAt: 'bad-date', localDay: 1, localHour: 7, x: 0, z: 0 }] } }), /flora encounter timeline is malformed/i);
    assert.match(validate({ planetData: { worldProfiles: { 0: { floraEncounterRecords: [{ speciesIndex: 2, firstSeenAt: new Date().toISOString(), localDay: 1, localHour: 25, x: 0, z: 0 }] } } } }), /planetary flora encounter timeline is malformed/i);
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
    checked++;
    console.log('Biome-native flora distribution tests passed: 7 habitat cases.');
  } catch (error) {
    fail('Biome-native flora distribution tests failed: ' + error.message);
  }
}


const floraDiscoveryStart = html.indexOf('let floraEncounterCheckAt=0;');
const floraDiscoveryEnd = html.indexOf('const planetWorldDefaults', floraDiscoveryStart);
if (floraDiscoveryStart < 0 || floraDiscoveryEnd < 0) fail('Flora encounter discovery routine could not be isolated for tests.');
else {
  const floraDiscoverySource = html.slice(floraDiscoveryStart, floraDiscoveryEnd) + ';globalThis.updateFloraEncounterDiscovery = updateFloraEncounterDiscovery;';
  const makeFloraSandbox = ({ visible = true, plantX = 2, plantZ = 1, playerX = 0, playerZ = 0, crew = [], area = 'PLANET SURFACE' } = {}) => {
    const memories = [];
    const sandbox = {
      currentArea: area,
      planetData: { floraEncountered: [], floraEncounterRecords: [] },
      alienPlants: [{ species: 1, group: { visible, position: { x: plantX, z: plantZ } } }],
      playerAvatar: { position: { x: playerX, z: playerZ } },
      awayTeam: crew.length ? crew : [{ role: 'XENOECOLOGIST', model: { visible: false, position: { x: 100, z: 100 } } }],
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
    const nearby = makeFloraSandbox({ crew: [{ role: 'XENOECOLOGIST', model: { visible: true, position: { x: 2, z: 1 } } }] });
    nearby.updateFloraEncounterDiscovery(1);
    nearby.updateFloraEncounterDiscovery(2);
    nearby.updateFloraEncounterDiscovery(3);
    assert.deepEqual(Array.from(nearby.planetData.floraEncountered), [1]);
    assert.equal(nearby.planetData.floraEncounterRecords.length, 1);
    assert.equal(nearby.saveCalls, 1);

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
    const crystalback = getProfile(3), prismwing = getProfile(4), mirebell = getProfile(5);
    for (const profile of [crystalback, prismwing, mirebell]) {
      for (const type of ['alarm','family','forage','recognition','social']) assert.equal(profile[type].length, 2);
      assert.ok(profile.spacing > 0 && profile.duration > 0);
    }
    assert.equal(crystalback.wave, 'triangle');
    assert.ok(prismwing.recognition[0] > crystalback.recognition[0]);
    assert.ok(prismwing.spacing < crystalback.spacing);
    assert.ok(mirebell.duration > prismwing.duration);
    assert.equal(getProfile(0), null);
    checked++;
    console.log('Native fauna call-profile tests passed: three species, five call contexts and distinct acoustic envelopes.');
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


const nocturnalTargetStart = html.indexOf('function findVisibleNocturnalPollinationTarget(');
const nocturnalTargetEnd = html.indexOf('const nightMoths=[]', nocturnalTargetStart);
if (nocturnalTargetStart < 0 || nocturnalTargetEnd < 0) fail('Nocturnal pollinator target helper could not be isolated for tests.');
else {
  const targetSource = html.slice(nocturnalTargetStart, nocturnalTargetEnd) + ';globalThis.findVisibleNocturnalPollinationTarget=findVisibleNocturnalPollinationTarget;';
  const targetSandbox = {};
  try {
    runInNewContext(targetSource, targetSandbox, { timeout: 1000 });
    const findTarget = targetSandbox.findVisibleNocturnalPollinationTarget;
    const plants = [
      { group: { visible: false } },
      { group: { visible: true } },
      { group: { visible: false } },
      { group: { visible: true } }
    ];
    assert.equal(findTarget(plants, 0), 1, 'A hidden initial target must be skipped.');
    assert.equal(findTarget(plants, 2), 3, 'Search must continue from the requested offset.');
    assert.equal(findTarget(plants, 3), 3, 'A visible target at the start index should be retained.');
    plants[1].group.visible = false;
    assert.equal(findTarget(plants, 0), 3, 'A biome change must redirect to the remaining visible flora.');
    plants[3].group.visible = false;
    assert.equal(findTarget(plants, 0), -1, 'No visible native flora must return a safe no-target result.');
    assert.equal(findTarget([], 0), -1, 'An empty flora population must be safe.');
    plants[1].group.visible = true;
    assert.equal(findTarget(plants, NaN), 1, 'Non-finite search offsets must safely fall back to the first visible slot.');
    assert.equal(findTarget(plants, Infinity), 1, 'Infinite search offsets must safely fall back to the first visible slot.');
    assert.equal(findTarget(plants, -1), 1, 'Negative offsets must wrap deterministically to a visible slot.');
    checked++;
    console.log('Nocturnal pollinator tests passed: hidden-target rejection, deterministic reselection, biome visibility changes and empty-habitat safety.');
  } catch (error) {
    fail('Nocturnal pollinator tests failed: ' + (error.stack || error.message));
  }
}


const activityStart = html.indexOf('function getFaunaDailyActivityMultiplier(');
const activityEnd = html.indexOf('const planetNightFactor', activityStart);
if (activityStart < 0 || activityEnd < 0) fail('Fauna daily-activity helper could not be isolated for tests.');
else {
  const activitySource = html.slice(activityStart, activityEnd) + ';globalThis.getFaunaDailyActivityMultiplier=getFaunaDailyActivityMultiplier;';
  const activitySandbox = {};
  try {
    runInNewContext(activitySource, activitySandbox, { timeout: 1000 });
    const activity = activitySandbox.getFaunaDailyActivityMultiplier;
    assert.equal(activity('diurnal', 0, 0), 1);
    assert.ok(activity('diurnal', 1, 0) < activity('diurnal', 0, 0), 'Diurnal movement should soften at night.');
    assert.equal(activity('nocturnal', 0, 0), .42);
    assert.equal(activity('nocturnal', 1, 0), 1, 'Nocturnal activity should peak at night.');
    assert.equal(activity('crepuscular', 0, 1), 1, 'Crepuscular activity should peak at twilight.');
    assert.ok(activity('crepuscular', 0, 0) < activity('crepuscular', 0, 1));
    assert.equal(activity('unknown', 0, 0), .8, 'Unclassified fauna should use a stable neutral fallback.');
    assert.equal(activity('nocturnal', NaN, Infinity), .42, 'Invalid clock inputs should safely fall back to daytime.');
    checked++;
    console.log('Fauna daily-rhythm tests passed: diurnal, nocturnal, crepuscular, neutral fallback and invalid clock inputs.');
  } catch (error) {
    fail('Fauna daily-rhythm tests failed: ' + (error.stack || error.message));
  }
}



const gaitStart = html.indexOf('function getFaunaDailyActivityMultiplier(');
const gaitEnd = html.indexOf('const planetNightFactor', gaitStart);
if (gaitStart < 0 || gaitEnd < 0) fail('Fauna gait-activity helper could not be isolated for tests.');
else {
  const gaitSource = html.slice(gaitStart, gaitEnd) + ';globalThis.getFaunaGaitActivityMultiplier=getFaunaGaitActivityMultiplier;';
  const gaitSandbox = {};
  try {
    runInNewContext(gaitSource, gaitSandbox, { timeout: 1000 });
    const gait = gaitSandbox.getFaunaGaitActivityMultiplier;
    assert.equal(gait('diurnal', 'wander', false, 1, 0), .52, 'Routine diurnal gait should soften at night.');
    assert.equal(gait('nocturnal', 'inspect', false, 1, 0), 1, 'Routine nocturnal gait should remain lively at night.');
    assert.equal(gait('diurnal', 'drink', false, 1, 0), 1, 'Drinking gait should not inherit routine day/night damping.');
    assert.equal(gait('diurnal', 'wade', false, 1, 0), 1, 'Wading gait should retain its state response.');
    assert.equal(gait('diurnal', 'wander', true, 1, 0), 1, 'Urgent fleeing must never be slowed by daily rhythm.');
    assert.equal(gait('diurnal', 'social', false, 1, 0), 1, 'Social movement must retain its state response.');
    checked++;
    console.log('Fauna gait-state tests passed: routine rhythms, care/social states and urgent fleeing.');
  } catch (error) {
    fail('Fauna gait-state tests failed: ' + (error.stack || error.message));
  }
}



const routineStart = html.indexOf('function getFaunaDailyActivityMultiplier(');
const routineEnd = html.indexOf('const planetNightFactor', routineStart);
if (routineStart < 0 || routineEnd < 0) fail('Fauna daily-routine helper could not be isolated for tests.');
else {
  const routineSource = html.slice(routineStart, routineEnd) + ';globalThis.getFaunaDailyRoutineWeights=getFaunaDailyRoutineWeights;';
  const routineSandbox = { THREE: { MathUtils: { clamp: (value, min, max) => Math.max(min, Math.min(max, value)) } } };
  try {
    runInNewContext(routineSource, routineSandbox, { timeout: 1000 });
    const weights = routineSandbox.getFaunaDailyRoutineWeights;
    const diurnalDay = weights('diurnal', 0, 0, .5, .3);
    const diurnalNight = weights('diurnal', 1, 0, .5, .3);
    assert.ok(diurnalNight.rest > diurnalDay.rest, 'Diurnal fauna should favour rest during night.');
    assert.ok(diurnalNight.graze < diurnalDay.graze, 'Diurnal routine grazing should soften at night.');
    const nocturnalDay = weights('nocturnal', 0, 0, .5, .3);
    const nocturnalNight = weights('nocturnal', 1, 0, .5, .3);
    assert.ok(nocturnalDay.rest > nocturnalNight.rest, 'Nocturnal fauna should favour rest during daytime.');
    const crepuscularDusk = weights('crepuscular', 0, 1, .5, .3);
    const crepuscularDeepNight = weights('crepuscular', 1, 0, .5, .3);
    assert.ok(crepuscularDeepNight.rest > crepuscularDusk.rest, 'Crepuscular fauna should favour twilight activity over deep-night activity.');
    for (const result of [diurnalDay, diurnalNight, nocturnalDay, nocturnalNight, crepuscularDusk, crepuscularDeepNight]) {
      assert.ok(result.graze >= .08 && result.graze <= 1.4);
      assert.ok(result.rest >= .08 && result.rest <= 1.6);
      assert.ok(result.wander >= .18);
    }
    const malformed = weights('unknown', NaN, Infinity, 'bad', null);
    assert.ok(Number.isFinite(malformed.graze) && Number.isFinite(malformed.rest) && Number.isFinite(malformed.wander), 'Malformed preferences must produce finite weights.');
    checked++;
    console.log('Fauna circadian routine tests passed: diurnal, nocturnal, crepuscular and bounded malformed-input handling.');
  } catch (error) {
    fail('Fauna circadian routine tests failed: ' + (error.stack || error.message));
  }
}



const forageStart = html.indexOf('function findFaunaForageTarget(');
const forageEnd = html.indexOf('const planetNightFactor', forageStart);
if (forageStart < 0 || forageEnd < 0) fail('Fauna forage-target helper could not be isolated for tests.');
else {
  const forageSource = html.slice(forageStart, forageEnd) + ';globalThis.findFaunaForageTarget=findFaunaForageTarget;';
  const forageSandbox = {};
  try {
    runInNewContext(forageSource, forageSandbox, { timeout: 1000 });
    const choose = forageSandbox.findFaunaForageTarget;
    const plants = [
      { group: { visible: true, position: { x: 1, z: 0 } }, vitality: .92, soilNutrient: .6, species: 0 },
      { group: { visible: true, position: { x: 2, z: 0 } }, vitality: .84, soilNutrient: .7, species: 1 },
      { group: { visible: false, position: { x: .5, z: 0 } }, vitality: 1, soilNutrient: 1, species: 0 },
      { group: { visible: true, position: { x: 3, z: 0 } }, vitality: .2, soilNutrient: .9, species: 0 }
    ];
    assert.equal(choose(plants, 0, 0, [1, .9], 0, 20, 10), 1, 'A recently grazed patch should be avoided when another viable patch exists.');
    assert.equal(choose([plants[0]], 0, 0, [1], 0, 20, 10), -1, 'A sole patch should be allowed to recover rather than immediately grazed again.');
    assert.equal(choose([plants[0]], 0, 0, [1], 0, 20, 20), 0, 'A recovered patch should become available after its cooldown.');
    assert.equal(choose(plants, 0, 0, [1], -1, 0, 10), 0, 'Hidden and depleted plants must not be selected.');
    assert.equal(choose([], 0, 0, [1], -1, 0, 10), -1, 'An empty flora population must be safe.');
    assert.equal(choose(plants, NaN, 0, [1], -1, 0, 10), -1, 'Invalid actor coordinates must not produce a target.');
    checked++;
    console.log('Fauna forage recovery tests passed: patch rotation, cooldown expiry, hidden/depleted rejection and malformed-input safety.');
  } catch (error) {
    fail('Fauna forage recovery tests failed: ' + (error.stack || error.message));
  }
}



const floraRecoveryStart = html.indexOf('function getFloraRecoveryDelta(');
const floraRecoveryEnd = html.indexOf('const planetNightFactor', floraRecoveryStart);
if (floraRecoveryStart < 0 || floraRecoveryEnd < 0) fail('Flora recovery helper could not be isolated for tests.');
else {
  const floraRecoverySource = html.slice(floraRecoveryStart, floraRecoveryEnd) + ';globalThis.getFloraRecoveryDelta=getFloraRecoveryDelta;';
  const floraSandbox = { THREE: { MathUtils: { clamp: (value, min, max) => Math.max(min, Math.min(max, value)) } } };
  try {
    runInNewContext(floraRecoverySource, floraSandbox, { timeout: 1000 });
    const delta = floraSandbox.getFloraRecoveryDelta;
    const healthy = delta(0, .8, .7, 0, 0, 0, 40);
    const depleted = delta(0, .8, .7, 0, 0, 0, 0);
    assert.ok(healthy > depleted, 'Rested flora should recover faster than recently grazed flora.');
    const pollinated = delta(0, .8, .7, 8, 0, 0, 40);
    assert.ok(pollinated > healthy, 'Pollination history should support recovery.');
    const drought = delta(0, .2, .2, 0, 0, 0, 40);
    assert.ok(drought < healthy, 'Dry, nutrient-poor conditions should reduce recovery.');
    const storm = delta(0, .8, .7, 0, 0, 1, 40);
    assert.ok(storm < healthy, 'Strong wind stress should reduce recovery.');
    const seasonal = delta(0, .8, .7, 0, 2, 0, 40);
    assert.ok(seasonal < healthy, 'The dormant season should temper recovery.');
    const resilient = delta(2, .8, .7, 0, 0, 0, 40);
    assert.ok(resilient > healthy, 'Resilient flora species should recover at their distinct rate.');
    for (const args of [[NaN, NaN, Infinity, NaN, NaN, Infinity, NaN], ['bad', 'bad', 'bad', 'bad', 'bad', 'bad', 'bad']]) {
      assert.ok(Number.isFinite(delta(...args)), 'Malformed ecology inputs must never produce a non-finite recovery delta.');
    }
    checked++;
    console.log('Flora recovery ecology tests passed: grazing rest, pollination, drought, wind, season, species and malformed inputs.');
  } catch (error) {
    fail('Flora recovery ecology tests failed: ' + (error.stack || error.message));
  }
}



const forageSignalStart = html.indexOf('function getForageSignalFollowDuration(');
const forageSignalEnd = html.indexOf('const planetNightFactor', forageSignalStart);
if (forageSignalStart < 0 || forageSignalEnd < 0) fail('Forage-call response helper could not be isolated for tests.');
else {
  const forageSignalSource = html.slice(forageSignalStart, forageSignalEnd) + ';globalThis.getForageSignalFollowDuration=getForageSignalFollowDuration;';
  const forageSignalSandbox = {};
  try {
    runInNewContext(forageSignalSource, forageSignalSandbox, { timeout: 1000 });
    const duration = forageSignalSandbox.getForageSignalFollowDuration;
    assert.ok(duration('wander', false, false, 0, 5, 2, 3, 9) > 0, 'A calm ordinary animal should follow an active food call without needing a separate social-peer lock.');
    assert.equal(duration('flee', false, false, 0, 5, 2, 3, 9), 0, 'Fleeing animals must ignore food calls.');
    assert.equal(duration('wander', true, false, 0, 5, 2, 3, 9), 0, 'Rare fauna must not be pulled into common-group food calls.');
    assert.equal(duration('wander', false, true, 0, 5, 2, 3, 9), 0, 'Storm conditions must suppress routine food-call following.');
    assert.equal(duration('wander', false, false, 8, 5, 2, 3, 9), 0, 'Animals under active threat memory must not follow.');
    assert.equal(duration('wander', false, false, 0, 5, NaN, 3, 9), 0, 'Invalid food coordinates must be rejected.');
    assert.equal(duration('wander', false, false, 0, 5, 2, 3, 5), 0, 'Expired calls must not trigger following.');
    assert.ok(duration('wander', false, false, 0, 5, 2, 3, 100) <= 4.2, 'Follow duration must remain bounded.');
    checked++;
    console.log('Forage-call response tests passed: independent group response, threat/storm/rare exclusions and bounded duration.');
  } catch (error) {
    fail('Forage-call response tests failed: ' + (error.stack || error.message));
  }
}


const crewObservationStart=html.indexOf('const crewWildlifeObservationProfiles=');
const crewObservationEnd=html.indexOf('function crewOpinion(',crewObservationStart);
if(crewObservationStart<0||crewObservationEnd<0)fail('Species-aware companion observation profiles could not be isolated for tests.');
else{
 const source=html.slice(crewObservationStart,crewObservationEnd)+';globalThis.getCrewWildlifeObservationProfile=getCrewWildlifeObservationProfile;';
 const sandbox={};
 try{
  runInNewContext(source,sandbox,{timeout:1000});
  const profile=sandbox.getCrewWildlifeObservationProfile;
  const roles=['ENGINEER','XENOECOLOGIST'];
  for(const role of roles){
   const values=Array.from({length:6},(_,index)=>profile(role,index));
   for(const item of values)assert.ok(Number.isFinite(item.tempo)&&item.tempo>0&&Number.isFinite(item.left)&&Number.isFinite(item.right)&&Number.isFinite(item.head)&&Number.isFinite(item.spread)&&item.dwell>=3&&item.dwell<=5&&item.cooldown>=20&&item.cooldown<=36);
   assert.equal(new Set(values.map(item=>item.tempo)).size,6,'Each native species must have a distinct observation rhythm.');
  }
  assert.notEqual(profile('ENGINEER',0).left,profile('XENOECOLOGIST',0).left,'Engineering and xenobiology specialists must use distinct fieldwork poses.');
  assert.equal(profile('ENGINEER',99).tempo,profile('ENGINEER',0).tempo,'Unknown species indices must use the safe base profile.');
  assert.equal(profile('XENOECOLOGIST',-1).tempo,profile('XENOECOLOGIST',0).tempo,'Negative species indices must use the safe base profile.');
  assert.equal(profile('ENGINEER',3).dwell,4.4,'Longer, deliberate fauna observations must use their authored dwell time.');
  assert.equal(profile('XENOECOLOGIST',4).cooldown,22,'Quick, delicate fauna observations must use their authored cooldown.');
  checked++;
  console.log('Companion fauna observation tests passed: six species rhythms, two specialist poses and safe fallback.');
 }catch(error){fail('Companion fauna observation tests failed: '+(error.stack||error.message));}
}
if(!html.includes('getCrewWildlifeObservationProfile(member.role,member.bioObserveTarget.speciesIndex)'))fail('Live wildlife observation must use the species-aware specialist profile.');

const faunaRecognitionStart=html.indexOf('function sanitizeCrewFaunaRecognition(');
const faunaRecognitionEnd=html.indexOf('function crewOpinion(',faunaRecognitionStart);
if(faunaRecognitionStart<0||faunaRecognitionEnd<0)fail('Crew-fauna recognition helper could not be isolated for tests.');
else{
 const source=html.slice(faunaRecognitionStart,faunaRecognitionEnd)+';globalThis.recordCrewFaunaRecognition=recordCrewFaunaRecognition;globalThis.sanitizeCrewFaunaRecognition=sanitizeCrewFaunaRecognition;';
 const sandbox={};
 try{
  runInNewContext(source,sandbox,{timeout:1000});
  const record=sandbox.recordCrewFaunaRecognition,state={},animal={speciesIndex:2};
  const first=record(state,animal,'ENGINEER',10);
  assert.equal(first.greeting,false,'A first encounter must not imply familiarity.');
  record(state,animal,'ENGINEER',20);
  const third=record(state,animal,'ENGINEER',30);
  assert.equal(third.greeting,true,'Repeated safe observations should eventually produce a greeting.');
  assert.ok(third.familiarity>=.225&&third.familiarity<=1);
  assert.equal(record(state,animal,'XENOECOLOGIST',30).greeting,false,'Familiarity must be tracked independently for each specialist.');
  assert.equal(record(state,animal,'ENGINEER',31).greeting,false,'Greeting cooldown must prevent repeated reactions.');
  assert.equal(record(state,{speciesIndex:2},'ENGINEER',80).greeting,true,'Recognition must persist in the world record across animal object recreation.');
  assert.equal(record(state,animal,'UNKNOWN',90).familiarity,0,'Unknown roles must not create recognition records.');
  assert.equal(record(null,animal,'ENGINEER',90).greeting,false,'Missing world state must fail safely.');
  const restored=sandbox.sanitizeCrewFaunaRecognition({'2:ENGINEER':{familiarity:.6,encounters:8,lastEncounterAt:900,lastGreetingAt:880},'bad:key':{familiarity:1},'3:XENOECOLOGIST':'invalid'});
  assert.equal(restored['2:ENGINEER'].familiarity,.6,'Valid saved familiarity must survive migration.');
  assert.equal(restored['2:ENGINEER'].encounters,8,'Valid encounter counts must survive migration.');
  assert.equal(restored['2:ENGINEER'].lastEncounterAt,0,'Runtime timestamps must reset safely after reload.');
  assert.equal(restored['2:ENGINEER'].lastGreetingAt,-999,'Greeting cooldown must not become stuck after reload.');
  assert.equal(Object.keys(restored).length,1,'Malformed and unsupported saved records must be discarded.');
  assert.equal(Object.keys(sandbox.sanitizeCrewFaunaRecognition([])).length,0,'Non-object saved data must fall back to an empty record set.');
  checked++;
  console.log('Crew-fauna recognition tests passed: repeat encounters, per-specialist memory, cooldown and safe fallback.');
 }catch(error){fail('Crew-fauna recognition tests failed: '+(error.stack||error.message));}
}
if(!html.includes('animal.crewGreetingUntil>elapsed')||!html.includes('greetingCrew.model.position'))fail('Recognised fauna must visibly orient toward the familiar specialist.');

const approachStart=html.indexOf('function getFaunaApproachRadius(');
const approachEnd=html.indexOf('function animate(frameNow=',approachStart);
if(approachStart<0||approachEnd<0)fail('Temperament-aware scalar response helper could not be isolated outside the frame loop.');
else{
 const source=html.slice(approachStart,approachEnd)+';globalThis.getFaunaApproachRadius=getFaunaApproachRadius;';
 const sandbox={THREE:{MathUtils:{clamp:(v,min,max)=>Math.max(min,Math.min(max,v))}}};
 try{
  runInNewContext(source,sandbox,{timeout:1000});
  const response=sandbox.getFaunaApproachRadius;
  const cautious=response('cautious',0,.5),gentle=response('gentle',0,.5),curious=response('curious',0,.5),trusted=response('cautious',1,.5);
  assert.ok(cautious>gentle&&gentle>curious,'Cautious fauna should notice approaches earlier than curious fauna.');
  assert.ok(trusted<cautious,'Familiarity should soften the approach radius.');
  assert.ok(response('unknown',0,.5)>curious,'Unknown temperaments should use the safe neutral fallback.');
  checked++;
  console.log('Temperament-aware scalar response tests passed: profile ordering, familiarity and fallback.');
 }catch(error){fail('Temperament-aware scalar response tests failed: '+(error.stack||error.message));}
}
if(!html.includes('animal.approachResponseUntil=elapsed+linger')||!html.includes("animal.socialSignal='curious-observation'"))fail('Approach responses must retain a bounded pause and optional curious cue.');
if(!html.includes("animal.stateUntil=animal.approachResponseUntil>elapsed?animal.approachResponseUntil:elapsed+.7"))fail('Wildlife alert state must honour the temperament-specific pause.');
if(html.indexOf('function getFaunaApproachRadius(')>html.indexOf('function animate(frameNow='))fail('Temperament helper must stay outside the per-frame animation function.');

const forageLearningStart=html.indexOf('function getFaunaForageLearningBonus(');
const forageLearningEnd=html.indexOf('function findFaunaForageTarget(',forageLearningStart);
if(forageLearningStart<0||forageLearningEnd<0)fail('Culturally learned forage helper could not be isolated.');
else{
 const forageTargetEnd=html.indexOf('function getForageSignalFollowDuration(',forageLearningEnd);
 const source=html.slice(forageLearningStart,forageTargetEnd)+';globalThis.getFaunaForageLearningBonus=getFaunaForageLearningBonus;globalThis.findFaunaForageTarget=findFaunaForageTarget;';
 try{
  const sandbox={THREE:{MathUtils:{clamp:(value,min,max)=>Math.max(min,Math.min(max,value))}}};runInNewContext(source,sandbox,{timeout:1000});
  const bonus=sandbox.getFaunaForageLearningBonus,target=sandbox.findFaunaForageTarget;
  assert.equal(bonus(2,-1,.9),0,'Unlearned fauna must retain baseline forage scoring.');
  assert.ok(bonus(2,2,.7)>0,'Cultural knowledge should favour a learned forage species.');
  assert.equal(bonus(1,2,.7),0,'Learned forage preference must not favour a different species.');
  assert.equal(bonus(2,2,9),1.1,'Cultural forage preference must remain capped.');
  assert.equal(bonus(2,2,NaN),0,'Malformed cultural knowledge must safely fall back to baseline.');
  assert.equal(bonus(2,-4,-1),0,'Invalid learned species and negative knowledge must not create a preference.');
  const plants=[{species:0,group:{visible:true,position:{x:1,z:0}},vitality:.9,soilNutrient:.5},{species:1,group:{visible:true,position:{x:1.5,z:0}},vitality:.9,soilNutrient:.5}];
  assert.equal(target(plants,0,0,[.5,.5],-1,0,10,-1,0),0,'Novices should keep the existing nearest-equivalent forage choice.');
  assert.equal(target(plants,0,0,[.5,.5],-1,0,10,1,1),1,'Experienced fauna should favour a learned species when nearby options are otherwise comparable.');
  checked++;
  console.log('Culturally learned forage tests passed: novice baseline, matching species preference, mismatch, bounds and malformed values.');
 }catch(error){fail('Culturally learned forage tests failed: '+(error.stack||error.message));}
}
if(!html.includes('animal.learnedForageIndex??-1,animal.culturalKnowledge||0')||!html.includes('if(Number.isInteger(forage.species))animal.learnedForageIndex=forage.species'))fail('Live grazing must record the food species and apply cultural forage knowledge.');

const learnedSignalStart=html.indexOf('function getFaunaLearnedSignalProfile(');
const learnedSignalEnd=html.indexOf('function animate(frameNow=',learnedSignalStart);
if(learnedSignalStart<0||learnedSignalEnd<0)fail('Learned fauna signal helper could not be isolated.');
else{
 const source=html.slice(learnedSignalStart,learnedSignalEnd)+';globalThis.getFaunaLearnedSignalProfile=getFaunaLearnedSignalProfile;';
 try{
  const sandbox={};runInNewContext(source,sandbox,{timeout:1000});
  const profile=sandbox.getFaunaLearnedSignalProfile;
  const novice=profile(0,0,0),experienced=profile(5,.8,.7),capped=profile(99,9,9);
  assert.equal(novice.reach,0,'Untrained fauna should retain baseline signal reach.');
  assert.ok(experienced.reach>novice.reach&&experienced.response>novice.response,'Learned vocabulary and culture should improve relay and response.');
  assert.ok(capped.reach<=4&&capped.response<=.9,'Learned signal benefits must remain bounded.');
  assert.ok(profile(-4,-1,-2).reach===0,'Malformed negative knowledge must safely fall back to zero.');
  checked++;
  console.log('Learned fauna signal tests passed: novice baseline, cultural growth, caps and malformed data.');
 }catch(error){fail('Learned fauna signal tests failed: '+(error.stack||error.message));}
}
if(!html.includes('peerSignalProfile.response')||!html.includes('learnedSignalProfile.reach'))fail('Learned culture must influence signal propagation and peer response.');
const frameDiagnosticsStart = html.indexOf('function showAuroraRuntimeError(');
const animateStart = html.indexOf('function animate(frameNow=');
const animateEnd = html.indexOf('function getAuroraOrientationMode', animateStart);
if (frameDiagnosticsStart < 0 || animateStart < 0 || animateEnd < 0) fail('World-frame diagnostics or animation loop could not be located.');
else {
  const frameLoop = html.slice(frameDiagnosticsStart, animateEnd);
  assert.ok(frameLoop.includes("showAuroraRuntimeError('WORLD UPDATE',frameError)"), 'World-update exceptions must be isolated and reported.');
  assert.ok(frameLoop.includes("showAuroraRuntimeError('WORLD RENDER',renderError)"), 'Renderer exceptions must be isolated and reported.');
  assert.ok(frameLoop.includes("renderer.info.render.calls===0"), 'An empty frame must produce an on-screen diagnostic.');
  checked++;
  console.log('World rendering regression checks passed: update isolation, render isolation and empty-frame diagnostics.');
}

const petHudStart = html.indexOf("const petHud=document.createElement('div')");
const petHudEnd = html.indexOf('const updatePetHud=', petHudStart);
if (petHudStart < 0 || petHudEnd < 0) fail('Companion HUD markup could not be isolated for layout checks.');
else {
  const petHudSource = html.slice(petHudStart, petHudEnd);
  assert.ok(petHudSource.includes("petHudToggle.id='petHudToggle'"), 'Companion HUD must expose its collapse toggle.');
  assert.ok(petHudSource.includes("makePetHudGroup('petHudSocial'"), 'Wildlife status and friend control must be grouped.');
  assert.ok(petHudSource.includes("makePetHudGroup('petHudAbilities'"), 'Companion abilities must be grouped separately.');
  assert.ok(html.includes("'HABITAT '+petState.habitatMoments.length+' · SHELTERS '"), 'Habitat count must use the unambiguous dot separator.');
  assert.ok(html.includes('#petHud .petHudStats>span{white-space:nowrap'), 'Companion status values must not wrap mid-value.');
  assert.ok(html.includes('#mission{top:68px!important}'), 'Mobile landscape mission panel must clear the top-left brand.');
  checked++;
  console.log('Companion HUD regression checks passed: collapse control, grouped wildlife/ability controls, single-line stats and title spacing.');
}

assert.ok(html.includes("sprout:{name:'Pipkin'") && html.includes("mossback:{name:'Moss'"), 'Sproutling/Pipkin and Moss companion profiles must remain distinct.');
assert.ok(html.includes("petFieldGiftButton').addEventListener('click'") && html.includes(":'LUMEN CALL'"), 'Lumen Call must remain the sprout profile field-gift ability label.');
checked++;
console.log('Companion identity/ability binding checks passed: Pipkin, Moss and Lumen Call mapping.');
 
if (!process.exitCode) console.log('AURORA source validation passed: ' + checked + ' inline script/import-map blocks checked; required interface and core-system markers present.');
