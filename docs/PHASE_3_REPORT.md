# Phase 3 — Combat (online)

## What the server owns now

`server/src/motion.js` (still exported as `MotionSessions`) runs the match at 30 Hz:

- **Fire validation**: weapon must be in the server-side loadout, cooldown, magazine and
  reload time are checked by the server. A client cannot choose damage or ammo.
  Empty magazine starts a reload (or switches back to গুলেল when out of reserve).
  Shot spread and bullet speed are rolled on the server.
- **Bullets**: server moves every bullet in ≤10 px steps, checks map solids, map bounds
  and players. Rocket (বজ্রপাত) and potka (পটকা) explode on impact or at end of life.
- **Lag compensation**: the server keeps 400 ms of each player's reported positions and
  rewinds other players by the shooter's ping, capped at 200 ms.
- **Grenades**: বোমা and পাদ are simulated by the server (gravity, bounce, 2 sub-steps).
  বোমা does area damage and push-free damage only (the client still gets no knockback
  state from the server). পাদ creates a 5.6 s gas cloud (14 damage every 0.3 s).
- **Melee (লাঠি)**: 86 px range, 45 damage, 0.55 s cooldown.
- **Damage, death, respawn**: 3 s respawn at the spawn point farthest from living
  players, 2 s spawn protection (no damage, no pickups), full loadout on respawn.
  Falling out of the map or touching a kill zone kills the player (water).
- **Pickups**: weapon, health (+50, cap 100) and fuel pickups from `maps/*.json`
  are owned by the server. Respawn times: weapon 13.5 s, health 20 s, fuel 16 s.
  Weapon pickups give a random weapon from the existing `PICKUP_WEAPONS` list.
- **Events**: `bullet_spawn`, `hit`, `damage`, `explosion`, `death`, `respawn`,
  `pickup_taken`, `pickup_spawn`, `loadout`, `nade_shot`, `melee`, `place`.

## Shared and protocol

- `shared/weapons.js` reads the existing `js/weapons.js` values (no gameplay numbers
  copied or changed). `shared/geometry.js` holds point/segment helpers.
- `shared/config.js` gained `COMBAT` (all online-only tunables) and
  `PROTOCOL_VERSION` is now **2** (old clients get "গেম আপডেট করো").
- `scripts/extract-maps.js` now exports weapon, health and fuel pickups for each map.
  Collision rectangles and spawns are unchanged. `npm run maps:validate` passes.
- Message rate limit: 30 messages/s, burst 60 (so held flame weapons are not kicked).

## Client

- `client/online/motion-view.js`: own combat state from server `loadout`/`damage`
  events, predicted bullets and grenade that are replaced by the server's
  `bullet_spawn`/`nade_shot` for the same shot, visual bullets, gas, effects and
  kill feed entries (same wording and dedupe as offline).
- `js/online-scene.js`: aim (mouse / touch aim joystick / gentle auto-aim on phones),
  fire, grenade, melee, reload, weapon switch keys; draws pickups, bullets, grenades,
  explosions, gas, avatars with HP bars and protection ring, own HP/ammo strip,
  hit marker, hurt flash, kill feed, death card with respawn countdown. Use the real
  character art is NOT done yet (simple avatar drawing is still used).
- `js/game.js`: routes online key/right-click/touch buttons to the online scene;
  game.js cache version is `v=32`.
- `client/online/online.css`: touch aim joystick and nade/melee buttons are visible
  again during online matches (only the offline pickup prompt is hidden).

## How to try it on PC

1. `npm --prefix server ci` (once), then `npm run server` in one window.
2. `npm run web` in another window, open `http://localhost:3000` in two tabs.
3. Both tabs: পতাকা তুলে ধরো → রুম খুলি / কোড দিয়ে ঢুকি → তৈরি → শুরু করো.
4. After the countdown, move with A/D/Space, aim with the mouse, hold click to shoot.
   G/E = grenade, R = reload, Q = switch weapon, F/V or right-click = melee.

## Tests run

| Check | Result |
| --- | --- |
| `npm test` (20 tests, includes new `tests/combat.test.mjs`) | Pass |
| `node --test integration/online.test.mjs` | Pass |
| `npm run maps:validate` | Pass |
| `npm run build:www` | Pass |
| Browser two-tab combat match | Not run in this session |

## Known gaps / notes

- Knockback from explosions and melee is not sent to clients (movement is client-owned).
- পাদ gas is drawn by the client from the first explosion event only; the cloud is not
  removed early by the server if a player dies inside it.
- No movement sanity checks yet (teleport/speed limits are Phase 6 hardening).
- Server-side friendly-fire rules, flag, score, timers and win condition are Phase 4/5.
- The website `.vercelignore` still excludes `scripts/`, which contains
  `collision-loader.js`. Fix before deploying to Vercel.
