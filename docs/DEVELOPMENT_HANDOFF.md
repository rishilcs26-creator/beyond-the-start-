# BEYOND THE STARS: AURORA — Developer Handover

Last reviewed: 2026-12-25  
Repository: https://github.com/rishilcs26-creator/beyond-the-start-  
Reviewed source baseline: `ecology/build-165-species-daily-activity-rhythms`  
This document is a technical handover, not a claim that the game is finished or that every planned system is implemented.

## 1. Project identity and non-negotiable creative direction

BEYOND THE STARS: AURORA is a cinematic, first-person space-adventure prototype centred on life aboard a spacecraft, travelling to alien worlds, discovering ecosystems and meeting the beings that inhabit them.

The experience must remain wonder-, discovery- and adventure-led. Do not turn it into a constant mission checklist. The player should be able to wander, observe, experiment, return to familiar places and make discoveries at their own pace. Missions should be rare, optional invitations—not the dominant structure.

### Visual direction

The project's authoritative visual reference is the user's **Complete Visual Art Direction Guide, Version 1.0**. Preserve this distinction:

- Ship interiors, characters, wildlife, plants, props and interactive objects: fully 3D, polished and explorable.
- Planets, distant environments, skies and outer space: painterly atmospheric presentation can coexist with the 3D world.
- Ship palette: warm ivory, beige, champagne, brushed bronze and amber, with restrained blue-grey/cyan technical accents.
- Space palette: deep navy, with carefully controlled luminous accents.
- Living things use a hybrid direction: about 50% stylized realism, 20% photorealism, 15% alien/exotic, 10% bioluminescent and 5% elegant/mechanical-bio where suitable.
- Maintain detailed materials, lighting, atmosphere, animation and audio. Keep the experience responsive on iPhone; the target is 60 FPS, but do not claim this target has been achieved without device profiling.

Avoid replacing the 3D game with static promotional art or cutscenes. The quality bar applies during ordinary gameplay too.

## 2. Source of truth and repository map

The public GitHub repository is the canonical source:
`https://github.com/rishilcs26-creator/beyond-the-start-`

At the reviewed Build 165 development baseline:

- `index.html` is the main application and currently contains the interface, styles, import map, Three.js scene, game systems and inline JavaScript modules. It is a large single-file prototype; edit carefully and keep systems modular through clearly named functions and data structures.
- `scripts/validate-game.mjs` runs source-level validation and isolated tests for save validation, startup recovery, species discovery gating and biome-native distribution.
- `.github/workflows/validate-game.yml` runs that validator with Node.js 20 on relevant pull requests and pushes to main.
- `assets/mocap/` exists as an asset directory. Do not assume that model/audio/image subdirectories or a production asset pipeline exist; inspect the repository before relying on them.
- There is no `package.json` at the reviewed baseline. The validator uses Node built-ins; do not invent npm scripts or dependencies without adding and documenting them.
- `README.txt` contains an old deployment note. It is historical and is not permission to deploy. Do not deploy to Netlify.

Useful direct links:
- Main source: `https://github.com/rishilcs26-creator/beyond-the-start-/blob/ecology/build-165-species-daily-activity-rhythms/index.html`
- Validation script: `https://github.com/rishilcs26-creator/beyond-the-start-/blob/ecology/build-165-species-daily-activity-rhythms/scripts/validate-game.mjs`
- CI workflow: `https://github.com/rishilcs26-creator/beyond-the-start-/blob/ecology/build-165-species-daily-activity-rhythms/.github/workflows/validate-game.yml`

## 3. Current implementation — verified source markers and established project history

The current validator requires these interface elements: `intro`, `settingsOverlay`, `joystick`, `lookZone`, `travelOverlay`, `journalOverlay`, `atlasOverlay` and `dialogueOverlay`.

The current source/validator also verifies these systems or entry points:

- `window.__auroraStartGame`: game start entry point.
- `applyWorldBiome`: biome application.
- `drawExpeditionAtlas`: expedition atlas rendering.
- `isSpeciesEncountered`: per-species discovery visibility logic.
- `addPlanetaryFauna`: planetary fauna creation.
- `isSpeciesNativeToBiome`: biome/species affinity rules.
- `landOnSelectedWorld`: selected-world landing flow.
- `updateUI`: recurring UI/save update path.
- `animate`: render/update loop.
- `exportPortableCampaign` and `importPortableCampaign`: user-controlled campaign transfer.
- `applyTouchControlPreferences`: mobile control preference handling.
- WebGL context-loss handling.

Established project history includes a Three.js first-person ship/planet experience, mobile touch movement/look/action controls, ship spaces such as cafeteria/recreation/hydroponics, NPC interactions, optional activities, engineering repairs, XP/credits/skills/career progression, local campaign saving, portable save transfer, planetary exploration, fauna and companion systems. The project history also records the first planet Veyra Prime and an away team including Chief Engineer Sol and Tavi the Botanist. Treat historical feature descriptions as project context; verify exact current behaviour in source before refactoring.

The game has wildlife relationship and discovery systems, including per-species discovery gating, species encounter records, wildlife memory/relationship state and biome-native distribution. The current validator explicitly tests that:
- a generic wildlife-seen flag does not reveal every species;
- a species is revealed only when its own discovery evidence exists;
- rare wildlife uses a separate rare-discovery flag;
- selected species are native to particular biome indices and not others.

Portable campaign validation currently checks save version, captain name, planetary data, companion kind (glider/mossback/sprout), crew/skills/assignments, repairs, credits/XP, deep-space sightings, species encounter records and world-profile archives. Startup recovery tests cover primary and backup saves, malformed data and future-version saves. Preserve backward compatibility with older saves.


## 3A. Recent development additions through Build 165

The following systems are present in the current development line; see the linked pull requests for exact review scope and current CI state:

- **Build 159 — spoken flora reflections:** optional Sol/Tavi reflections on native plant discoveries, with persistent crew memories. These are invitations, not required dialogue.
- **Build 160 — native flora interaction gating:** companion nurture, wildlife shelter, nutrient return and ambient flora-wonder loops ignore hidden/non-native plants.
- **Build 161 — live performance diagnostics:** append `?performance=1` to the local URL to show sampled FPS, frame time, render scale, draw calls, triangles, geometry and texture counts. This is instrumentation, not a certified 60-FPS result.
- **Build 162 — persistent wildlife habitat ranges:** common visible fauna positions and home-range centres are stored relative to each planet and restored on return. Temporary behaviour resets; rare/hidden fauna are excluded.
- **Build 163 — habitat-aware fauna communication:** hidden fauna are excluded from peer threat, family, social and foraging communication loops.
- **Build 164 — nocturnal pollinator habitat gating:** luminous moths choose only visible flora, reselect after biome visibility changes, and safely idle when no valid plants exist.
- **Build 165 — species daily activity rhythms:** native fauna have diurnal, crepuscular or nocturnal movement/gait multipliers driven by the existing planetary day/night/twilight clock. Urgent fleeing and care states are not slowed.

### Current development PRs and validation

- **PR #173** — native flora interaction/companion habitat gating. It remains open on its feature branch; its base/ancestry must be reviewed before any merge.
- **PR #187** — Build 164. The source validator passed on the corrected run, and the PR was squash-merged into its feature base branch (`stability/bulk-160-native-flora-interaction-gating`), not into `main`.
- **Build 165** is being rebased onto the validated Build 164 feature-branch merge so the two changes can be reviewed as a clean stack. Its replacement PR and CI result must be checked before merge.
- Do not merge either PR until the latest Actions run is green and the branch ancestry is reviewed. No claim is made here that browser, speech, visual, or physical iPhone tests have passed.
- These are development build numbers, not a count of finished or released game builds. `main` remains the stable release branch; GitHub feature branches/PRs are used for development.

## 3B. Build 164–165 implementation notes

- `findVisibleNocturnalPollinationTarget(plants, startIndex)` performs a bounded deterministic scan and returns `-1` if no visible plant exists. Moth actors reselect if a biome hides their current target.
- `getFaunaDailyActivityMultiplier(cycle, night, twilight)` clamps clock values and supports `diurnal`, `crepuscular`, `nocturnal`, and a neutral fallback. It is applied only to routine wandering/inspection speed and gait intensity.
- `scripts/validate-game.mjs` isolates both helpers and tests visibility changes, empty habitats, invalid offsets and daily rhythm outputs.
## 4. Controls and platform considerations

The source describes:
- Desktop movement: WASD.
- Desktop interaction: E.
- Mobile landscape: left analog joystick to move, drag the right side to look, ACTION button to interact.
- Mobile UI includes safe-area-aware positioning and a left-handed layout preference.
- Portrait mobile displays a rotate-to-landscape notice; do not remove this without deliberately redesigning the touch UX.
- Test pointer/touch capture, camera look, interaction range, resize/orientation changes and settings overlays on actual devices when possible.

Do not claim iPhone compatibility/performance is verified from Node syntax tests alone. Browser tests and real-device testing are separate tasks.

## 5. Running and validating locally

The repository does not currently declare a package manager or build tool. A basic local workflow is:

1. Install a current Node.js release (CI uses Node 20).
2. Clone the repository and check out the exact branch you intend to test.
3. Serve the repository root with a simple local static HTTP server. Because the app uses ES modules/import maps and browser APIs, do not rely on opening `index.html` via `file://`.
4. Open the local URL in a modern browser with WebGL enabled.
5. Run the source validator from the repository root:

   ```sh
   node scripts/validate-game.mjs
   ```

6. Check the browser console, WebGL rendering, save/load, touch input and any changed interactions.
7. Test on an iPhone in landscape before describing mobile performance as verified.

The GitHub Actions workflow currently runs `node scripts/validate-game.mjs`. It is a structural/syntax and isolated-logic test suite—not a full browser integration, visual regression, asset validation, accessibility, memory, thermal or 60-FPS test.

## 6. Safe GitHub development workflow

The user has delegated the safest workflow to the development assistant:

1. Keep `main` stable.
2. Start each meaningful build from the correct reviewed development head, not from an unrelated or stale branch.
3. Use a descriptive feature branch.
4. Make a coherent, integrated change. The user's approximate planning target is about 5% of the overall game's development scope per major build; this is a planning target, not a measured completion claim.
5. Add or update tests alongside the implementation.
6. Run `node scripts/validate-game.mjs` locally where available and inspect the full diff.
7. Open a pull request with a clear summary, test evidence, known limitations and screenshots/video only when they genuinely exist.
8. Review changed files, CI and mergeability before merging. Do not merge unrelated or unreviewed pull requests.
9. Keep the feature-branch/PR stack understandable. Clearly state the base branch; a PR merged into another feature branch is not the same as being merged into `main`.
10. Update this handover when architecture or workflow materially changes.

**Deployment restriction:** GitHub-only updates by default. Do not trigger, request or perform Netlify builds, previews or deployments unless the user explicitly authorizes that action. This protects the user's Netlify credits.

## 7. Engineering rules for future changes

- Inspect the current code and call sites before changing a function. The large `index.html` has tightly coupled runtime state.
- Preserve existing IDs, localStorage keys and save fields unless a migration is included.
- Keep save data bounded and validate imported data before mutating the active campaign.
- Make imports transactional: validate first, apply changes safely, and roll back if a write/readback step fails.
- Keep rare discoveries spoiler-gated; never reveal every species because one creature was seen.
- Keep biome-native distribution deterministic and explainable. Avoid random species placement that contradicts the planet's ecology.
- Separate persistent state (discovery, relationship memory, habitat/home ranges, player choices) from transient runtime state (current animation, flee timer, temporary steering, particles).
- On world changes, restore the destination world's state rather than carrying another planet's state across.
- Avoid unbounded arrays, per-frame allocations, repeated geometry/material creation and expensive full-scene traversals.
- Reuse geometries/materials where safe; dispose of resources when removing objects.
- Prefer delta-time-based motion and bounded update work. Profile before optimizing based on assumptions.
- Respect reduced motion/audio preferences if present; avoid sudden high-intensity flashes or audio.
- Keep keyboard and touch paths functionally equivalent.
- Never describe a feature as complete solely because its source marker exists. Verify runtime behaviour.

## 8. Recommended next development priorities

These are proposed priorities, not a claim that they are already implemented:

1. **Per-world habitat continuity:** persist the home range and last safe location of common fauna per planet; restore it when the player returns; keep rare encounters independently gated. Validate imported habitat data and cap its size.
2. **Wildlife daily-life behaviours:** strengthen grazing, resting, flock/herd cohesion, curiosity, threat response, social spacing and return-to-home-range behaviour without turning wildlife into quest markers.
3. **Ecological feedback:** make plants, weather/biome conditions and nearby creatures influence animal activity in a lightweight, deterministic way.
4. **Away-team field behaviour:** optional crew members observe, scan or comment on discoveries; avoid constant dialogue and objective spam.
5. **Planetary exploration quality:** improve landmarks, points of interest, ambient audio layers, environmental storytelling and navigation without intrusive waypoints.
6. **Save reliability:** add versioned migrations, bounded snapshots, backup recovery tests and export/import round-trip tests.
7. **Performance and device validation:** instrument frame time, draw calls, geometry/material counts, memory and thermal behaviour on target iPhones.
8. **Automated browser testing:** add a browser-based smoke test for startup, world landing, controls, overlays, save/load and WebGL failure recovery.

Each build should focus on one coherent slice, not attempt all eight priorities at once.

## 9. Definition of done for a build

A build is ready for review only when:

- the change matches the exploration-first creative direction;
- existing saves and controls remain compatible or have a tested migration;
- code paths and integration points have been inspected;
- validator tests cover normal, invalid and boundary cases;
- CI status is checked and reported accurately;
- the diff contains only intended files;
- known limitations are disclosed;
- no unapproved deployment was triggered.

## 10. Handover prompt for another developer or AI

Use this prompt when continuing in a new conversation:

> Continue developing BEYOND THE STARS: AURORA in the GitHub repository `rishilcs26-creator/beyond-the-start-`. First inspect the latest repository state, open pull requests, feature branch ancestry and CI. Do not assume that the highest build number is merged into main. Follow the Developer Handover document and the user's Complete Visual Art Direction Guide Version 1.0. Keep the game wonder-, discovery- and adventure-led, not mission-heavy. Preserve the cinematic 3D gameplay quality, mobile landscape controls and iPhone performance target. Each major build should be a substantial, integrated slice (roughly 5% planning target, never a fabricated completion metric), with tests, review and honest reporting. Work on a feature branch, open a PR, inspect checks and merge only when safe. GitHub updates only: do not trigger Netlify deployments, builds or previews unless explicitly authorized. Do not claim runtime or device testing unless actually performed.

---
