# Ashen Vow

Spar with the guard on the bridge at Cinderfall Keep. This is a single-player 3D combat demo built with Three.js and WebGL 2.

## Play

Open `dist/index.html` in a modern browser. Hardware accelerated WebGL 2 gives the highest detail. Browsers with software graphics use a CPU renderer with simpler shadows and lighting. Both renderers use the same moving joints and sword contact calculations. The game, recordings, fonts and textures are contained in that file. You can move or rename it. No account, network connection or installation is needed to play. Sound starts on your first input.

| Action | Desktop |
| --- | --- |
| Move | W A S D |
| Sprint | Hold Shift while moving |
| Attack | Left click or J. Hold to chain strikes |
| Guard | Hold right click or K |
| Parry | Start guarding just before a blow lands |
| Dodge | Space with a direction, or Space alone to step back |
| Dash slash | Attack while sprinting |
| Shield bash | Tap attack while guarding |
| Heal | R or click the flask |
| Lock on or release | Q or middle click |
| Camera | Arrow keys |
| Pause, see controls or restart | Esc or P |
| Toggle sound | M |

On a touch screen, move with the left stick and push it all the way to sprint and use the right buttons for combat. Tap the flask to heal. Drag the scene to turn the camera while unlocked.

The camera locks onto the guard automatically when you approach unless you have already toggled targeting. Watch the sword brighten as he winds up. A perfectly timed guard staggers him and increases the damage of your counterattacks. Drop your shield between attacks to regain stamina faster. Drinking takes time and a hit can interrupt it.

You have three flasks per attempt. Restarting resets the duel. Progress is not saved between plays.

## Build and test

The JavaScript project uses Node.js and npm. From this directory run the following commands.

```sh
npm ci
npm run build
```

Open the new `dist/index.html`. To serve it locally with Python 3, run `python3 -m http.server 3000 --bind 127.0.0.1 --directory dist` and visit http://localhost:3000.

Run `node tests/duel.mjs` for combat checks. Run `npm test` for both combat and browser tests. Browser tests use Chromium from /usr/bin/chromium when available, otherwise install the Playwright browser with `npx playwright install chromium`. Run `node tests/shot.cjs` for a screenshot of the production build.

## Make it your own

- In `src/duel.js`, change the starting health in `reset()`, the attack costs in `playerStep()`, and the attack patterns in `bossStep()`.
- In `src/knight.js`, change armor, weapon geometry, cape motion and poses.
- In `src/world.js`, edit the architecture, braziers, and landscape. Movement boundaries are in `limit()` in `src/duel.js`.
- In `src/render.js` and `src/effects.js`, tune the lighting, sky, particles and weapon trails.
- In `src/sound.js`, edit the recorded sword sounds and synthesized ambience. In `src/main.js`, edit input, camera and game events.
- In `src/shell.html` and `src/ui.css`, change the HUD, menus, icons, and touch controls.

The precomputed textures in `assets` are ready for use. To regenerate them, run `python textures.py` with numpy, scipy and Pillow installed. Rebuild the HTML after making changes.

## Combat assets

The included Mercenary sword geometry comes from the supplied FBX with game-specific metal and leather materials. The original materials and MAX file are not needed at runtime. Motion data is sampled at 40 Hz from the supplied GLB clips and Quaternius Universal Animation Library (CC0). The dedicated library sprint loop replaces the standalone sprint file, which matched the bash motion. See `src/motion.js` for limb retargeting, the attack arcs, and blade contact checks. Both the motion data and the mesh are embedded in the offline HTML. The internal name `boss` in the original code now refers to the regular guard.

## Third-party components

Three.js is distributed under the MIT license. Cinzel and Crimson Pro are distributed under the SIL Open Font License. Their license texts are embedded at the end of the HTML file and included in the source archive.


## Sound and motion playback

The animation loop starts when the arena loads. A first click, touch, or keystroke enables audio. Press M to mute or unmute. The sword lift is visible while standing still. Hold J or left click for the three-strike combo.

The following user-supplied recordings are bundled in the HTML and included in the assets directory.

- daviddumaisaudio-sword-slash-with-metallic-impact-185435.mp3 supplies the beginning of a swing and the metallic impact during a parry.
- olivia_parker-sword-hit-flesh-demo-310494.mp3 plays on a successful hit.
- freesound_community-sword-35999.mp3 supplies the ringing steel when raising the guard, blocking and parrying.

The audio engine skips quiet lead-ins, adjusts levels and uses separate parts of the recordings. The original MP3s are unmodified. Browser tests measure animated blade displacement and Web Audio sample starts in addition to the combat checks.
