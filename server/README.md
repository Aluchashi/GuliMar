# Online lobby server

Use Node 20 or newer. The existing Capacitor project declares Node 24 or newer for its full build.

From the repository root

~~~powershell
npm --prefix server ci
npm run server
~~~

The server listens on port 8080 by default. Check `http://localhost:8080/health`.
For a separate local web server, run `npm run web` in another terminal. Open
`http://localhost:3000` in two tabs and select **পতাকা তুলে ধরো**.

## Environment

| Variable | Default | Purpose |
| --- | --- | --- |
| PORT | 8080 | HTTP and WebSocket port |
| NODE_ENV | development | Enables production origin policy when set to production |
| ALLOWED_ORIGINS | empty | Comma-separated exact web origins |
| TRUST_PROXY | 0 | Set to 1 only behind a trusted proxy |
| RECONNECT_MS | 30000 | Reconnect window in ms; after it the seat is freed and the host role moves |
| MAX_ROOMS | 40 | Maximum active rooms |
| MAX_PLAYERS_TOTAL | 200 | Maximum connected, authenticated players |
| ALLOW_NO_ORIGIN | 0 | Permit origin-less clients in production when set to 1 |
| WEB_PORT | 3000 | Local development web server port |

Capacitor localhost origins are accepted in production. Keep `ALLOW_NO_ORIGIN`
off in production unless an origin-less client is intentionally supported.

## Render

The root `render.yaml` blueprint sets these values. Or create a Web Service
from the repository root. Use Singapore if it is suitable
for your players. Set the build command to `npm --prefix server ci` and the
start command to `node server/src/index.js`. Set `NODE_ENV=production` and
`ALLOWED_ORIGINS=https://YOUR-VERCEL-DOMAIN`. Set `TRUST_PROXY=1` only if
the service is reachable exclusively through the trusted proxy. Render supplies
`PORT`. Configure the health check path as `/health`.

After deployment, set `onlineServerUrl` in the root `config.json` to the
service's public `wss://` URL. Deploy the website so the APK can fetch this
public configuration. See the Phase 1 report for the APK build setting.

## Tests

~~~powershell
npm test
npm run maps:validate
npm run test:integration
npm run build:www
~~~

On Windows with Edge installed, `node scripts/check-online-ui.mjs` runs the
two-tab smoke test. Set `EDGE_PATH` if Edge is installed elsewhere.

The current client can show clock statistics in the lobby with `?debug=net`.
The clock changes require no additional server environment variables.

## Match simulation (Phase 3)

`server/src/motion.js` simulates bullets, grenades, gas, damage, death, respawn,
spawn protection and pickups for an online match. Weapon numbers come from the
existing `js/weapons.js` through `shared/weapons.js`; online-only values live in
`COMBAT` in `shared/config.js`. `PROTOCOL_VERSION` is 2, so APKs built with
protocol 1 show "গেম আপডেট করো" until they are rebuilt.

## Teams, reconnect and chat (Phase 5)

Team mode keeps a team score (`teamScores`) and turns friendly fire off.
A disconnected player keeps the seat for `RECONNECT_MS` (default 30000 ms);
`hello` with `resumeToken` inside the window restores the same id, team, slot
and score. The host role moves to the next active player after the window.
Preset chat is limited to the 5 `CHAT_PRESETS` entries and one message per
800 ms per player.

## Movement sanity (Phase 6)

A `state` message that moves a player faster than the game allows (pad launch
1050 px/s, fall cap 1100 px/s, run 250 px/s) is rejected: the server keeps its
last position and sends `place` with `why: "correction"` so the client snaps
back. Limits live in `COMBAT` (`stateMaxPxPerSec`, `stateTolerancePx`,
`stateMaxWindowMs`, `stateMaxVx`, `stateMaxVy`) in `shared/config.js`. The
metric `sanityRejects` counts rejected steps.

