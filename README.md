# Ashen Vow

An offline 3D sword duel with SDL2 input and sound, CPU rendering and a Skia HUD.

Install Node.js 22.12+ and SDL2 (Debian or Ubuntu libsdl2-2.0-0, Windows SDL2.dll on PATH, macOS brew install sdl2). Extract the project, open a terminal in its folder and run `npm ci` once online. Run `npm start` to play offline. No server required.

- WASD move, Shift sprint, Space dodge
- J or left click strike, K or right click guard
- Q or middle click lock on, arrows rotate camera
- R heal, M audio, Escape pause, Enter resume or replay, F10 quit

Run `npm test` for combat checks and a headless SDL attack test.

The Mercenary sword, GLB motions and MP3 effects were supplied for this project. Check their redistribution terms before republishing. Motion data includes Quaternius Universal Animation Library clips (CC0). See licenses for credits.
