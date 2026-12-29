# Ashen Vow • Unity development branch

This is an in-progress Unity 2022.3 LTS port of the Cinderfall Keep duel. The existing Node desktop app still runs from the repository root. The Unity project has its own C# simulation and built-in rendering pipeline. Nothing here deploys the browser game.

## Prepare Hero.zip and A.zip on Windows

This path uses the original Drive downloads on your PC. It does not upload the contents to GitHub. It needs Node 22.12+, Unity 2022.3 LTS with Windows Build Support, and the two unchanged ZIP files. Close Unity first.

1. Save Hero.zip and A.zip in Downloads. In PowerShell at the repository root, run `.\Unity\Prepare.ps1`. To use other locations supply `-HeroZip "D:\Hero.zip" -MotionZip "D:\A.zip"`. It verifies the two original SHA-256 digests, extracts to Unity/Local, lists the files in Local/Inventory.csv, installs dependencies and runs the export. Existing extracted folders will not be overwritten.
2. Open Unity/ in Unity Hub. For a humanoid FBX choose **Ashen Vow → Import humanoid from D drive**. The extracted Local/Hero folder takes priority over D:\Hero. Choose the main rig if there are multiple FBX files. Check avatar, material assignments, scale and grip alignment. Other formats may need conversion or a Unity prefab as described below.
3. In Play mode, F7 previews all imported takes. In the Windows Unity Editor set the Game view to a fixed 1280 × 720 or 1920 × 1080, keep that tab focused and press F8. The recorder runs through every imported take at 30 fps on the replacement hero. It saves a silent, labelled H.264 MP4 in Unity/Recordings. Escape cancels. A partial file never receives the completed filename. Both modes require a bound replacement avatar. This is a review of the sampled poses in place, separate from real gameplay and combat balance tests.

The importer recursively reads supported skeletal GLBs and FBXs, takes all animation tracks grouped by clip, and skips exact duplicate files. It maps named bipeds (including common Mixamo names) to the existing articulated rig. Root travel is controlled by the game. The proxy does not transfer finger, facial or cloth channels. A clip with unmapped bones fails import. Check Assets/Resources/Keep/takes.json for the actual list, estimated contact fractions and slots. Unmatched actions have slot -1 and are review-only until assigned. Distinct takes of the same action cycle on successive entries.

To tune mapping create Local/Motions/motions.json, for example `{"Combat/Cleave.glb":{"slot":9,"contact":0.36}}`. Keys can be relative paths with forward slashes or exact take labels. Slots 0–12 correspond to idle, jog, sprint, guard, drink, hit, death, slash, return cut, heavy, dash, shield bash and roll. Re-run `node Unity/bake.mjs Unity/Local/Motions` from the repository root. This bypasses archive extraction. Run `node Unity/slots.test.mjs` for filename routing tests.

## Manual preparation without the ZIP helper

Install Node 22.12 or later, Unity 2022.3.62f1 and Windows Build Support. From the repository root in PowerShell run

```powershell
npm ci
node Unity/bake.mjs "D:\Animations"
```

Use the actual folder containing the animation GLBs or FBXs. Source files stay in place. Unknown joint names fail with a list of available bones. Without the folder argument it uses a procedural roll for diagnostics. That path does not test imported rolls.

The exporter reuses the repository's stonework, rigged armour sections, cape, weapons, existing sampled motions, textures and three recordings. It generates a local resource pack. It does not require Blender. Use the Unity Hub **Add** button to open the Unity directory after export. Keep the built-in renderer and legacy Input Manager enabled. Play from an empty scene. The runtime creates the Keep on scene load.

### Replacement hero

For a rigged FBX with textures use **Ashen Vow → Import humanoid from D drive** on the Windows PC. It reads Local/Hero or D:\Hero, prompts for the FBX if needed, and copies model and texture sources to an ignored local folder. It never modifies the source. The FBX settings disable mesh compression and vertex welding and keep blend shapes. Texture settings disable resizing of non-power-of-two images and compression. Validate dimensions, weights, shading, avatar mapping, root pivot, world scale, cape rig and sockets in Unity before accepting the import. Unity import and hardware limits still apply.

For an existing Unity model, save a prefab with a valid Humanoid Animator at `Assets/Resources/Hero/Player.prefab`. Keep any Unity-specific materials, scripts, clothing and hair dependencies alongside the prefab. Do not run the FBX importer if using that route. Do not commit private character assets. Only a valid avatar replaces the original visible body. The proxy bones still drive the sword, shield and motion. Imported custom armour or cloth needs its own compatible rig.

Select **Ashen Vow → Build Windows player** to build into Unity/Build. Send the entire built folder including the data directory, after verification. The GitHub source archive itself is not a playable Windows build.

## Controls

WASD move, Shift sprint, J or left click cut, K or right click guard, guard plus attack bash, sprint plus attack dash, Space roll, Q or middle click lock, arrows orbit, R drink, M audio, Esc pause, Enter resume or replay, N restart when paused, F10 quit. F2 cycles rendering presets. F3 shows frame timings. CPU/GPU reporting requires supported frame timing instrumentation. A missing GPU reading is not a performance result.

## Verification

The data contract check reads 12 tracks, 708 frames and the Mercenary sword mesh. It checks the 11 move definitions, 120 Hz lunge integration and combo budget. The Unity build, EditMode tests and actual gameplay still require Unity. No performance or footage results have been recorded for this port.

1. In Window → General → Test Runner run Ashen.Tests in EditMode. Check the console for import, shader and avatar errors.
2. In Play mode approach the guard. Hold J for three seconds, then try repeated presses for ten bouts. A hold should initiate one strike. A full basic chain costs 74 stamina. Record wins, counters, guard breaks, stamina and recovery openings. Repeat with deliberate guard and dodge inputs.
3. Step through slow playback and check each stroke at contact, near misses, rolls in four directions, blocked heavy blows, delayed parries and healing interruption. Compare visible blade to hit sparks. Check 55–325 ms roll invulnerability and footing on the steps. Inspect the replacement character from front, side, rear and three-quarter views.
4. Test lock-on against pillars and the gate, loss/restart, the far bridge after the first kill and the second courtyard encounter. Confirm that the gate stays open and only the second victory ends play.
5. Proposed target is 1080p Medium on Windows 11, Ryzen 5 3600, GTX 1660, 16 GB RAM. In a standalone player warm up 30 seconds then profile 3 minutes per preset using Unity Profiler CPU and GPU modules. Compare 300-frame p95 windows against 16.67 ms. Capture the same approach, roll, counter and victory on main and this branch at 60 fps before publishing.

## Reference scope

The five requested repositories were reviewed through their READMEs. No third-party runtime or Blender tools were installed. The port uses its own Unity implementations. [dotta](https://github.com/aimrdy/dotta-experiments) informed blade highlights, [MapSynth](https://github.com/xirtus/Mapsynth) the coupling of weathering and roughness, [Bob](https://github.com/Bndrwe/bob) the joint pivot hierarchy, [conceptual smooth rigging](https://github.com/gokayfem/conceptual-smooth-rigging) the pose inspection plan, and [Humanoit](https://github.com/azakhary/humanoit) the full-resolution character review workflow.
