# Ashen Vow • Unity development branch

This is an in-progress Unity 2022.3 LTS port of the Cinderfall Keep duel. The existing Node desktop app still runs from the repository root. The Unity project has its own C# simulation and built-in rendering pipeline. Nothing here deploys the browser game.

## Lost Warrior • Windows game and recording

This branch contains code only. Keep the original licensed model, textures and animation files local. Unity must have a valid Humanoid Avatar and a skinned hero. An unrigged mesh will need rigging before the capture can proceed.

1. Install and activate Unity 2022.3.62f1 with Windows Build Support and install Node.js 22.12 or newer. Close this project before running the script.
2. Keep the original Hero.zip and A.zip in Downloads. Alternatively place the extracted folders under Unity/Local/Hero and Unity/Local/Motions. The script reuses those folders if present. Optional previously supplied roll GLBs go in Unity/Local/Rolls.
3. From the repository root run `.\Unity\Record.ps1 -BuildGame` in PowerShell. The Windows player should appear at `Unity/Build/AshenVow.exe`. Keep all files in that folder together. Omit `-BuildGame` for recording alone. The optional arguments are `-HeroZip`, `-MotionZip` and `-EditorPath` for Unity.exe. Keep the Unity Game view visible at a fixed size until Explorer opens the finished file in Unity/Recordings. The silent H.264 recording labels the takes at 30 fps. A cancelled or failed capture keeps the partial suffix.

The script extracts only the original ZIPs or reuses existing directories. It installs locked dependencies, bakes the Keep, starts the Unity editor and invokes WarriorImport.BuildAndRecord when the build switch is supplied. The build checks the 24-source library, hero and shield before creating the Windows player. F7 in the game plays the labelled animation review. For manual use run `.\Unity\Prepare.ps1`, open the Unity folder in Unity Hub and choose **Ashen Vow → Import and record Lost Warrior**. F7 previews and F8 records again in Editor Play mode. Escape cancels. The recording uses the imported humanoid clips in place with the gameplay weapon sockets. It is an animation review, separate from a combat playthrough.

## Import checks

LostWarrior.json records the filenames, sizes and SHA-256 values reported by Drive. Import checks the model and every motion before copying to the local project. A different file, invalid avatar or missing clip raises a Console error. Inspect the affected file under Rig → Configure in Unity. The hero must have a skinned mesh with bone bindings. The recorder rejects native takes with no joint rotation exceeding 0.5 degrees. These checks cannot detect bad finger alignment, clipping, lighting or texture assignments. Review the result visually before distribution.

The provided set has 7 Unity-labelled and 17 UE5-labelled FBXs. Unity retargets them via Humanoid and a manually clocked PlayableGraph. Standard attacks, follow-ups and finishers cycle through variants. Guard cycles shield and sword blocks. Guard plus attack selects shield bash or shield dash. Sprint plus attack selects the sword dash. Right dodge plays on a rightward roll input. Sword Exit plays when idle after defeating the first guard. Death02 plays on player death. The new FBX folder has no sprint loop or roll. Other movement uses the existing rig data. Only one damage opportunity is awarded per committed move, even on a multi-cut recording. Contact times start at 43% of each clip and must be calibrated against Unity playback.

| Motion source | Action |
| --- | --- |
| Block_-_with_the_shield_unity.fbx | Block |
| Sword_-_heavy_combo_unity.fbx | Finish |
| Sword_Attack_Standing_unity.fbx | Cut |
| Sword_-_light_combo_unity.fbx | Return |
| Sword_-_heavy_slash_A_unity.fbx | Finish |
| Sword_-_light_slash_C_unity.fbx | Cut |
| Sword_-_dash_slash_ue5.fbx | Dash |
| Sword_-_slash_C_ue5.fbx | Return |
| Sword_-_heavy_slash_D_ue5.fbx | Finish |
| Sword_-_slash_combo_ue5.fbx | Return |
| Sword_-_slash_ue5.fbx | Cut |
| Shield_-_bash_ue5.fbx | Bash |
| Sword_-_light_slash_D_ue5.fbx | Return |
| Sword_-_light_slash_A_ue5.fbx | Cut |
| Block_-_with_the_sword_ue5.fbx | Block |
| Sword_-_slash_B_unity.fbx | Return |
| Dodge_Right_ue5.fbx | Right |
| Sword_-_heavy_slash_C_ue5.fbx | Finish |
| Sword_-_uppercut_slash_ue5.fbx | Cut |
| Sword_Exit_ue5.fbx | Exit |
| Sword_-_heavy_slash_B_ue5.fbx | Finish |
| Shield_-_dash_ue5.fbx | Bash |
| Sword_-_aerial_combo_ue5.fbx | Return |
| Death02_ue5.fbx | Dead |

## Alternative proxy-only motion export for other libraries

Install Node 22.12 or later, Unity 2022.3.62f1 and Windows Build Support. From the repository root in PowerShell run

```powershell
npm ci
node Unity/bake.mjs "D:\Animations"
```

Use a separate library of animation GLBs or FBXs. Do not bake A.zip here as that would duplicate native clips. Source files stay in place. Unknown joint names fail with a list of available bones. Without the folder argument it uses a procedural roll for diagnostics. That path does not test imported rolls.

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
