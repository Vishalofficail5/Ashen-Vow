# Ashen Vow • Unity development branch

This is an in-progress Unity 2022.3 LTS port of the Cinderfall Keep duel. The existing Node desktop app still runs from the repository root. The Unity project has its own C# simulation and built-in rendering pipeline. Nothing here deploys the browser game.

## Prepare the PC build

Install Node 22.12 or later, Unity 2022.3.62f1 and Windows Build Support. From the repository root in PowerShell run

```powershell
npm ci
node Unity/bake.mjs "D:\Animations"
```

Use the actual folder containing the Dodge roll GLBs. Source files stay in place. The exporter reads embedded GLB 2.0 skeletal animations, uses the first motion in each file, and deduplicates exact file matches. Unknown joint names fail with a list of available bones. Without the folder argument it uses a procedural roll for diagnostics. That path does not test imported rolls.

The exporter reuses the repository's stonework, rigged armour sections, cape, weapons, existing sampled motions, textures and three recordings. It generates a local resource pack. It does not require Blender. Use the Unity Hub **Add** button to open the Unity directory after export. Keep the built-in renderer and legacy Input Manager enabled. Play from an empty scene. The runtime creates the Keep on scene load.

### Replacement hero

For a rigged FBX with textures use **Ashen Vow → Import humanoid from D drive** on the Windows PC. It reads D:\Hero, prompts for the FBX if needed, and copies model and texture sources to an ignored local folder. It never modifies the source. The FBX settings disable mesh compression and vertex welding and keep blend shapes. Texture settings disable resizing of non-power-of-two images and compression. Validate dimensions, weights, shading, avatar mapping, root pivot, world scale, cape rig and sockets in Unity before accepting the import. Unity import and hardware limits still apply.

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
