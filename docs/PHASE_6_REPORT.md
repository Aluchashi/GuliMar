# Phase 6 report — Android rebuild, hardening, load test and deploy fixes

## What changed

### Movement sanity (hardening)
- The client still owns its movement, but the server now checks every `state`
  message (`server/src/motion.js`, `message()`):
  - a step faster than the game allows is rejected; the player stays at the
    server position and gets `place {x, y, why: "correction", q}` so the client
    snaps back (the client already handles `place` through `onlineScene.place`);
  - the allowed step grows with the real time since the last accepted step,
    capped at `COMBAT.stateMaxWindowMs` (400 ms), so a client that pauses and
    resumes cannot jump;
  - reported `vx`/`vy` are clamped to `stateMaxVx` (500) / `stateMaxVy` (1200).
- Limits live in `COMBAT` in `shared/config.js`: `stateMaxPxPerSec: 1300`
  (pad launch 1050, fall cap 1100, run 250), `stateTolerancePx: 28`,
  `stateMaxWindowMs: 400`, `stateMaxVx: 500`, `stateMaxVy: 1200`.
- The first state after a respawn is never rejected (respawn resets the check).
- New counter `sanityRejects` in the motion metrics and `stats()`.

### Deploy fixes
- `.vercelignore` excludes `scripts/`, and `index.html` loaded
  `scripts/collision-loader.js` → 404 on Vercel, so the game did not start on
  the web deploy. `collision-loader.js` now lives at the repository root;
  `index.html`, `scripts/build-www.js` and `scripts/dev-web.cjs` use it.
  `scripts/build-www.js` copies it into `www/` as before.
- New `render.yaml` blueprint (Singapore, `npm --prefix server ci`,
  `node server/src/index.js`, health check `/health`, `NODE_ENV=production`,
  `ALLOWED_ORIGINS` set in the dashboard).
- `server/README.md`: added `RECONNECT_MS` to the env table, Render blueprint
  note and the movement sanity section.

### Load test script
- Fixed a crash in `scripts/loadtest.js`: `measuring` was not declared in
  `run()` (ReferenceError after the first drive frame).

### Android
- `npm run apk` → `build:www` (www has protocol 2, team mode, chat and all
  Phase 5 client code), `cap sync android`, `gradlew assembleDebug`.
- `build/GuliMar-debug.apk` rebuilt (29,296,602 bytes, 21 Dec 16:49). The APK
  contains `assets/public/index.html`, `collision-loader.js`,
  `shared/constants.js` with `PROTOCOL_VERSION = 2`, `js/online-scene.js`,
  `client/online/ui.js` and `motion-view.js`.
- `android/local.properties` still points at the local SDK
  (`D:\Software\android-tools\sdk`), JDK 21.0.13.1+2.

## Test results

- `npm test`: 44/44 pass (6 new Phase 6 tests: normal steps accepted, teleport
  rejected + `place` correction + next step accepted, bounded catch-up after a
  pause, speed/fuel clamps, respawn not rejected, deploy-file check that every
  runtime script/style in `index.html` exists and is not Vercel-ignored).
- `node --test integration/online.test.mjs`: pass.
- `node --test integration/phase5.test.mjs`: pass.
- `npm run build:www`: pass (`www/index.html` uses root `collision-loader.js`).
- `npm run maps:validate`: pass (previous phase, maps unchanged).
- `node --check scripts/loadtest.js`: pass.
- 5-minute, 16-player load test (`docs/loadtest-phase6.json`):
  | clients | seconds | down B/s | down p95 | up B/s | up p95 | tick avg ms | tick p99 ms | tick max ms | states/s | snaps/s | skipped | heap MB | rss MB | CPU s |
  | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
  | 16 | 300.2 | 4740 | 4982 | 1145 | 1148 | 2.423 | 18.961 | 367.936 | 244 | 293 | 0 | 10 → 24 | 57 → 71 | 23.5 |
  (Synthetic coordinate traffic, JSON payload bytes only; server and clients on
  the same PC. The 368 ms max tick is a single startup spike; p99 is 19 ms.)
- Browser sanity (web path): served the root with `scripts/dev-web.cjs` and
  loaded it in headless Edge (`--dump-dom`). The page rendered, the root
  `collision-loader.js` ran and injected `js/online-scene.js`,
  `js/game.js?v=32`, `js/control-layout.js?v=2`; the menu DOM is present.
- APK build: `BUILD SUCCESSFUL in 14m 43s` (146 tasks). The first two attempts
  were aborted (one shell wrapper mistake, one Gradle daemon start that took
  about 12 minutes on this machine); no code change was needed.

## Known gaps
- No Android phone or emulator was connected (`adb devices` was empty), so the
  rebuilt APK was not installed or played on a device. The on-device gameplay
  test is still to do: `adb install -r build\GuliMar-debug.apk`, set
  `onlineServerUrl` in `config.json` (or use a LAN server) and play a match.
- The two-tab headless Edge UI check (`scripts/check-online-ui.mjs`) still
  fails on this PC with CDP `Runtime.enable timed out`. Chat bar, bubbles, team
  HUD and the correction snap-back were not viewed in a real browser.
- No Render or Vercel deployment was made from here: `config.json`
  `onlineServerUrl` is still empty until the Render URL exists, and
  `ALLOWED_ORIGINS` must be set to the Vercel domain.
- `BUILD_ANDROID.md` still says the Gradle build is quick; on this PC the first
  daemon start can take several minutes.
- `build/GuliMar.apk` (old, 20 Dec) is stale and unused; the current file is
  `build/GuliMar-debug.apk`.

## Next steps (Phase 7)
- Deploy: Vercel (static site from root) + Render (`render.yaml`), set
  `onlineServerUrl` in `config.json` and `ALLOWED_ORIGINS` on Render.
- Install the APK on a phone and run a real two-phone match (team mode, quick
  match, chat, reconnect).
- Optional: make `scripts/check-online-ui.mjs` work on this PC (CDP timeout).
