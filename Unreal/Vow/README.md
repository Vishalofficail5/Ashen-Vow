# Vow | Cinderfall Keep through Grib

UE 5.8 graybox on the separate `ue5/vow-grib` branch. The default map is Engine Entry. The runtime builds the bridge and toll vault when Play starts. No later area loads. Existing Unity and desktop games are separate.

## Controls

Follow the brass strips. Defeat both Keep guards, stand in front of the iron gate, press E and walk through. In the vault, get a pillar between you and Grib for Treasure Flood. Bait Belly Bounce near an open chest to stagger him.

| Input | Action |
|---|---|
| WASD | Move |
| Mouse or left/right arrows | Rotate view |
| Tab | Track nearby opponent |
| J or left mouse | Cut |
| H | Heavy |
| K or right mouse | Guard |
| Space | Dodge |
| R | Flask |
| E | Raise gate |
| Enter after falling | Retry |

## Motion inventory

The original 23 Grib tracks were identified in the campaign export. That export and the original mesh are unavailable on this remote branch. All original tracks are **missing from the Unreal package**. The graybox uses articulated, code-driven movement. No imported Unreal animation sequences are claimed.

| Motion | Existing export | UE graybox |
|---|---|---|
| Idle | idle, idle_p2 | breathing and stance |
| Walk | walk, walk_p2 | distance-driven steps |
| Turn | missing in both phases | pivot with alternating steps |
| Sweep | hook_sweep, hook_sweep_p2 | 800 ms backswing |
| Drag | hook_drag, hook_drag_p2 | 900 ms draw |
| Spit | coin_spit, coin_spit_p2 | 700 ms jaw opening |
| Bounce | belly_bounce, belly_bounce_p2 | 1200 ms landing circle and jump |
| Grab | snack_grab, snack_grab_p2 | 900 ms jaws and hands |
| Flood | treasure_flood, treasure_flood_p2 | 2000 ms lift and coins |
| Hit | hit, hit_p2 | recoil |
| Stagger | break, break_p2 | lowered body |
| Entrance | entrance | rises into view |
| Phase | phase_change | wider jaw and phase pause |
| Death | defeat | fall |

## Scope and defaults

Source-only vertical slice. Two existing guard archetypes stand in for the small encounters. This branch omits story sequences, progression and save data. The original Mera duel remains in the older game. This slice ends after Grib. The key message is a result screen only.

Proposed settings are a 1.97105 m player reference, 1.5 times player height for the guards, 2.25 times for Grib, and a 272.8 m trail. Heights are design targets. The graybox uses manual collision, CPU mesh particles with flickering lights and procedural poses. It needs visual scale, foot contact, camera, particles and performance checks in the editor. Browser GPU proof cannot establish those checks.

## Remote verification and deployment

The [workflow](../../.github/workflows/vow-strata.yml) runs the actual C++ simulation and a manifest check on a standard Linux runner. It excludes tests and tools from the Strata submission. A deployment commit on this branch beginning with `deploy(vow):` requests an owner grant using the Actions secret `STRATA_EMAIL`. The grant is scoped to read and push on Vow. Approval is by email. The runner keeps the token in memory and submits only to an empty project. No store listing, paid plan or streaming server is requested. A successful simulation is not an engine compile, a GPU verdict or Play mode evidence.
