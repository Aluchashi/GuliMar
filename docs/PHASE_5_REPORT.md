# Phase 5 report — team mode, 16 players, quick match, mid-match join, reconnect, chat

## What changed

### Team mode (2 teams: নীল / লাল)
- `settings.mode === 'team'` now keeps a team score in `session.teamScores = {blue, red}`.
- Joining or switching in team mode auto-balances: the smaller team gets the new
  player (tie → নীল). `team_swap` still lets a player move on their own.
- Friendly fire is off in team mode: bullets, melee, grenades and gas do nothing
  to a teammate (server side check in `motion.damage` / explosion damage).
- Flag points go to the carrier's team; killing the enemy flag carrier gives
  the killer's team 5 points; normal kill 1 point.
- Score limit, time-up and sudden death use the team totals. `match_end` carries
  `team: 'blue' | 'red' | null`; `match_info` carries `ts: [blue, red]`.
- HUD shows "নীল X" / "লাল Y" beside the timer and "আমার অবদান: N".
  Result screen shows the winning team and the team score line.

### 16 players
- Room `maxPlayers` can be set up to 16 (already allowed by map catalog).
- A full 16-player room starts, ticks and sends 20 Hz snapshots; the 17th join
  is refused with `room_full`.
- Team mode requires both teams to have at least one player
  (`not_enough_players` / `team_empty` / `not_all_ready`).

### Quick match
- `quick_match` picks a public room in lobby/countdown/running that has a free
  seat (lobby preferred, then the fullest room), otherwise it creates a new
  public room with the default settings.
- Full and private rooms are never offered in `room_list` nor joined by quick
  match.

### Mid-match join
- `rooms.join` accepts `lobby`, `countdown` and `running` states while a seat
  is free. A joiner in a running match gets:
  - a free slot (0–15) and a team spawn point,
  - 2 s spawn protection,
  - `match_start` (all players, active pickups, `startAt: now - 1000`) and
    `loadout`,
  - existing players get `player_joined`.

### Host migration, disconnect and reconnect
- A dropped socket no longer removes the player at once: `rooms.disconnect`
  marks `p.disconnected = true`, drops the flag if the carrier, and starts a
  timer for `config.resumeMs` (env `RECONNECT_MS`, default 30000 ms).
- Other players see the player as "অফলাইন" in the lobby and as dead (snap
  flag bit 16) in the match; the player is skipped by damage, pickups, gas and
  flag logic.
- Reconnect: `hello` with `resumeToken` inside the window restores the same
  player id, name, character, team, slot and score. The server sends `welcome`,
  `joined`, then `match_start` (via `motion.rejoin`) if the match is running.
  The client stores the token in `sessionStorage('guli.resume')`.
- When the window expires (or the room closes), the player is removed and the
  host role moves to the first remaining active player.
- `RECONNECT_MS` is read from the environment; `server/README.md` documents it.

### Preset chat
- 5 fixed Bangla presets in `shared/constants.js` `CHAT_PRESETS`
  (`ভালো খেললি!`, `এদিকে আয়!`, `পতাকা আমার!`, `বাঁচাও!`, `চল যাই!`).
- Client sends `chat_preset {i: 0..4}`; the server rate-limits to one per
  800 ms per player and relays `{t:'chat_preset', o: slot, i}` to the room.
- The client draws a speech bubble above the sender (1.8 s fade). A chat bar of
  5 buttons is shown during a match. No free text is possible.

## Files changed
- `shared/constants.js`: `RECONNECT_MS`, `CHAT_PRESETS`.
- `shared/protocol.js`: `player_joined`, `chat_preset`, `match_info.ts`,
  `lobby_state.players[].offline`; `player_joined` uses `spawnFields`.
- `server/src/config.js`: `resumeMs` (`RECONNECT_MS`).
- `server/src/rooms.js`: join in running match, `quick()`, `list()`,
  `disconnect()`, `remove()` host migration, `activeCount()`.
- `server/src/index.js`: `resumes` map, reconnect on `hello`, `chat_preset`
  relay with rate limit, `rematch` routing, `rooms.disconnect` on close.
- `server/src/motion.js`: team scores, friendly fire off, team-aware
  `topScores`/`infoMessage`/`award`/`finishMatch`/time-up, `join`, `rejoin`,
  `sendStart`, `disconnect`, `chat`, disconnected players skipped everywhere.
- Client: `client/online/motion-view.js` (chat, `player_joined`, team flag
  carry), `client/online/ui.js` (chat bar, resume token, offline label,
  team-aware results), `client/online/online.css` (`.on-chat`),
  `js/online-scene.js` (speech bubbles, team HUD).
- Tests: `tests/phase5.test.mjs` (9 tests), `integration/phase5.test.mjs`
  (1 websocket test), `tests/online.test.mjs` protocol samples,
  `integration/online.test.mjs` uses `RECONNECT_MS=200`.

## How to test
```
npm test
node --test integration/online.test.mjs
node --test integration/phase5.test.mjs
npm run maps:validate
npm run build:www
npm run server        # ws://127.0.0.1:8080
npm run web           # http://127.0.0.1:3000, open on two tabs or two phones
```
In the browser: create a public `দল` room, have a second player press
"দ্রুত ম্যাচ" while the match is running, send a preset line, then close one
tab and reopen it within 30 s.

## Test results (this phase)
- `npm test`: 38/38 pass (9 new Phase 5 unit tests).
- `node --test integration/phase5.test.mjs`: pass (mid-match quick match join,
  team balance, chat relay + rate/bad index rejection, reconnect token restores
  id/team/seat, host migration after window, expired token rejected).
- `node --test integration/online.test.mjs`: pass (3 runs).
- `npm run maps:validate`: pass.
- `npm run build:www`: pass.
- `node --check` on all changed JS files: pass.

## Known gaps
- Browser/Android UI was not viewed in this phase: the headless Edge check
  (`scripts/check-online-ui.mjs`) still times out with CDP
  `Runtime.enable/evaluate timed out`. Speech bubble, chat bar and team HUD
  drawing are therefore unverified in a real browser.
- 5-minute, 16-player load test and APK rebuild are Phase 6–7.
- `.vercelignore` excludes `scripts/`, so `scripts/collision-loader.js` 404s on
  Vercel until that is fixed in Phase 6.
- Quick match uses default settings for a new room (map/time/score) and does
  not prefer a mode.

## Next phase
Phase 6: Android sync + hardening — APK rebuild with protocol 2, gameplay
integration on device, speed/teleport sanity checks, load test (16 players,
5 minutes), deploy fixes (Vercel script path, Render).
