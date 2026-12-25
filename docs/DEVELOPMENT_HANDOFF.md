# BEYOND THE STARS: AURORA — Developer Handover

Last reviewed: 2026-12-25  
Repository: https://github.com/rishilcs26-creator/beyond-the-start-  
Reviewed source baseline: `wildlife/build-169-circadian-activity-rhythms`  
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

At the reviewed Build 162 development baseline:

- `index.html` is the main application and currently contains the interface, styles, import map, Three.js scene, game systems and inline JavaScript modules. It is a large single-file prototype; edit carefully and keep systems modular through clearly named functions and data structures.
- `scripts/validate-game.mjs` runs source-level validation and isolated tests for save validation, startup recovery, species discovery gating and biome-native distribution.
- `.github/workflows/validate-game.yml` runs that validator with Node.js 20 on relevant pull requests and pushes to main.
- `assets/mocap/` exists as an asset directory. Do not assume that model/audio/image subdirectories or a production asset pipeline exist; inspect the repository before relying on them.
- There is no `package.json` at the reviewed baseline. The validator uses Node built-ins; do not invent npm scripts or dependencies without adding and documenting them.
- `README.txt` contains an old deployment note. It is historical and is not permission to deploy. Do not deploy to Netlify.

Useful direct links:
- Main source: `https://github.com/rishilcs26-creator/beyond-the-start-/blob/integration/build-163-native-ecosystem-stack/index.html`
- Validation script: `https://github.com/rishilcs26-creator/beyond-the-start-/blob/integration/build-163-native-ecosystem-stack/scripts/validate-game.mjs`
- CI workflow: `https://github.com/rishilcs26-creator/beyond-the-start-/blob/integration/build-163-native-ecosystem-stack/.github/workflows/validate-game.yml`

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


## 3A. Recent integrated development work (Builds 159–162)

These changes are present in the current development line, subject to the PR/CI caveats below:

- **Build 159 — spoken flora reflections:** optional Sol/Tavi spoken reflections on Lumen Fern, Crystal Spire, Mireleaf and Skyseed discoveries, using the existing captain-moment voice path and persistent reflection memories. No forced dialogue or objectives.
- **Build 160 — flora discovery test correction:** the test fixture now supplies a hidden, distant xenobiologist when asserting a crew-memory event, plus a no-crew case. The runtime correctly does not create a crew memory when no crew member exists.
- **Build 161 — live performance diagnostics:** launch the browser build with ?performance=1 to display sampled FPS, frame time, renderer pixel ratio, primary-view draw calls/triangles and geometry/texture counts. The overlay is opt-in and absent in ordinary play. This measures runtime values; it does not certify a 60-FPS target.
- **Build 162 — per-world wildlife habitat continuity:** common visible native fauna have bounded, world-relative position/home-range records. Returning to a world restores those positions; new worlds use authored spawn anchors. Temporary behaviour is reset. Rare and hidden/non-native species are excluded. Active and archived portable-save habitat records are validated.

### Development branch / PR state at this handover

- Build 161 was merged into the wonder/bulk-159-spoken-flora-reflections development branch; it was not merged into main.
- Build 160's test correction was merged into that same development branch; it was not merged into main.
- Build 162 is proposed in PR #179: https://github.com/rishilcs26-creator/beyond-the-start-/pull/179. Its initial CI run exposed a syntax error in one new malformed-profile test; the test was corrected and a new CI run was queued. Recheck the latest workflow result before merging.
- PR #169 (Build 159) has had mergeability/branch-ancestry issues against its base. Do not assume the stack is ready for main; inspect and resolve the PR chain deliberately.
- The default main branch remains the stable release line. Build numbers are development sequence labels, not a count of complete shipped game releases.

## 3B. Integrated native ecosystem work (Builds 160–163)

The current integration branch also includes the following ecosystem improvements:

- **Build 160 — native flora interaction gating:** companion Rootsong, wildlife shelter selection, nutrient return and pet curiosity interactions ignore hidden/non-native flora. This prevents interactions with biome-inappropriate plants that are hidden from the player.
- **Build 161 — Field Atlas flora waypoints:** nearby visible native plants can appear as optional local waypoints, with their authored species names. Hidden and distant plants are not exposed.
- **Build 162 — species-specific fauna calls:** Crystalback, Prismwing and Mirebell use distinct alarm, family, forage, recognition and social call profiles, with different waveforms, pitches and note envelopes. These are synthesized sounds using the existing world-audio bus.
- **Build 163 — habitat-aware social communication:** hidden/non-native fauna are excluded from same-group alarm, shared-foraging, social-learning and communication-response loops. This prevents invisible actors from receiving or influencing local social signals.
- The branch retains the opt-in graphics diagnostics (?performance=1) and persistent per-world wildlife habitat snapshots introduced in the preceding integration work.

These are source-integrated features. Visual waypoint usability, actual sound mix/timbre, ecological behaviour and iPhone performance still require browser and device testing.

### Current branch consolidation

- `integration/build-163-native-ecosystem-stack` is the consolidated candidate branch for Builds 160–163 plus the prior diagnostics and habitat-persistence work.
- The earlier PR stack (#173, #176, #180, #182) contains overlapping versions of these features. Review their state before merging or closing them; do not merge duplicate feature branches blindly.
- PR #169 was closed unmerged after its base branch changed. Its useful changes are present in the earlier development branch, but the integration branch is being rebuilt on the newer rebased source line.
- The integration branch must pass its own GitHub Actions run before its pull request is merged. `main` remains the stable release branch.

## 3C. Build 164 — expanded native fauna diversity

Adds three new fully procedural 3D fauna species using the existing native-fauna actor and ecology simulation:

- **Aether Stag:** a taller, gentle canopy-edge grazer with branching luminous antlers and four animated legs. Native to temperate luminous, ancient forest and floating-island biomes.
- **Cinderling:** a compact, cautious volcanic burrow grazer with a faceted body, glowing dorsal spines and four animated legs. Native to crystalline desert, volcanic highlands and red-rock badlands.
- **Vesper Moth:** a hovering nocturnal luminous pollinator with translucent animated wings and fine antennae. Native to oceanic, glacial, bioluminescent wetland and gas-giant-moon biomes.

Each species has individual movement/ecology parameters and its own synthesized call profile. The new actor construction tests verify anatomy component counts and registration; biome tests verify positive and negative native-habitat membership; call tests verify distinct acoustic profiles.

These are procedural geometry prototypes, not final sculpted production assets. Their visual polish, animation silhouette, audio timbre, habitat placement and mobile GPU cost still require browser and physical-device review.

## 3D. Build 165 — expanded native flora diversity

Expands the procedural planetary flora catalog from four to seven named species while retaining the existing eleven plant actors and pooled geometry/material approach:

- **Sunveil Bloom:** warm gold foliage and a faceted luminous seed pod; native to temperate luminous, ancient forest and floating-island biomes.
- **Emberroot:** rust/copper foliage and an upright seed pod; native to crystalline desert, volcanic highlands and red-rock badlands.
- **Glacial Lantern:** cool blue-white foliage and a faceted lantern pod; native to oceanic, glacial, bioluminescent wetland and gas-giant-moon biomes.

Each species has its own leaf material palette, pod silhouette, leaf count, sway/pulse/attention/spread profile and explicit native-biome affinity. Existing fauna forage-preference arrays are expanded to seven plant species so the food-web simulation can express species-specific tastes.

Automated tests cover the seven-name catalog, unique pod geometry markers, material reuse, feeding preference shape and positive/negative biome-native distribution. This is a diversity expansion, not an increase in total plant actor count; final visual composition and plant density still need runtime review.

## 3E. Build 166 — optional Resonance Orchid discovery

Adds one rare Resonance Orchid near the ancient resonator. It is hidden until the player activates the resonator, and it only blooms on its native temperate, ancient-forest, wetland and floating-island biomes. Its six luminous petals, faceted core and soft halo use a dedicated procedural model.

The bloom is an optional environmental surprise, not a quest objective. When the player or away team encounters it, the species is recorded in the flora journal, the rare-flora discovery flag is persisted, and a short discovery cue plays. Returning to a world restores the bloom only when its resonator signal and native-biome conditions are satisfied.

Validation covers the rare-flora reveal helper, biome gating, ordinary-flora visibility, portable-save boolean validation and species catalog. The actual reveal sequence, audio mix and visual effect still require browser/device review.

## 3F. Build 167 — deterministic planet-specific flora habitats

Each world now receives a deterministic native-flora layout derived from its world index. Common plant clusters vary in position and spacing between destinations, while the rare Resonance Orchid remains anchored beside the ancient resonator. Layout generation uses a bounded seeded sequence rather than per-frame randomness.

Flora position offsets are saved relative to the planetary surface origin alongside vitality, moisture, soil nutrients and pollination state. Returning to a world restores its saved arrangement; legacy saves without position fields receive a deterministic layout and retain their existing plant condition records.

Portable-save validation now supports all eight flora species in root and world-profile encounter journals, validates bounded flora position records, and preserves older records without position fields. Tests cover same-world determinism, cross-world variation, saved-layout restoration, rare-plant anchors, eight-species journals and malformed coordinates.

## 3G. Build 168 — deterministic per-world wildlife habitats

Newly visited planets now receive a deterministic, world-index-seeded placement for common fauna. Species are spread around the planetary surface with clearance around major landing, oasis and resonator landmarks and minimum spacing between animals. Rare fauna are never moved by this layout generator.

Each common animal's generated position becomes its local home-range centre. Existing per-world wildlife habitat records override the generated position on return visits, preserving the player's discovered local ecosystem. Hidden/non-native species use the same deterministic fallback when no visible record exists, so their locations remain stable without exposing them in the Field Atlas.

Automated tests cover repeatability within a world, variation between worlds, rare-species exclusion, saved-position restoration and transient behaviour reset. Real-world pathing, terrain clearance and collision behaviour still require browser/device testing.

## 3H. Build 169 — species-specific circadian activity

Native wildlife now responds to the planet's actual day-cycle phase. Crystalback, Prismwing and Aether Stag are diurnal; Mirebell and Cinderling are crepuscular; Vesper Moth is nocturnal; the original common fauna use a mixed rhythm.

Activity profiles gently alter the balance of grazing, resting and wandering, routine duration and locomotion tempo. The system does not force a schedule or add objectives; it makes the same habitat feel different at dawn, dusk, day and night. Fleeing and protective responses retain their normal urgency.

Automated tests verify the diurnal, nocturnal and crepuscular activity windows. Actual day/night behaviour, animal readability, animation timing and mobile performance still require runtime review.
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
