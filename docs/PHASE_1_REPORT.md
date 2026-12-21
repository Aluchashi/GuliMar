# Phase 1 — Online foundation

## Scope and decisions

The lobby, protocol, server, map export and client connection screens are in
place. The match screen is a placeholder. Gameplay synchronization and scoring
remain outside Phase 1.

The repository contains four maps, `dhaka`, `sundarbans`, `haor` and
`chander`. The requested Launch map does not exist in the current source.
The export preserves all four existing maps and uses their actual IDs.
Character IDs likewise follow the existing character catalog.

Original collision blocks overlap in some maps. Their exact rectangles and
order are preserved. The validator permits only the recorded legacy overlap
pairs when legacy mode is enabled. Strict validation rejects overlaps.
Generated spawn and flag points are marked `generated: true` and need
playtesting for reachability. The existing collision blocks remain the fallback
if JSON loading or equality checks fail. Set
`window.GULI_USE_JSON_COLLISION = false` before the loader to force fallback.

## Files

- `shared/` contains protocol validation, constants, character IDs, name rules,
  map validation and limits.
- `maps/` contains the four exported JSON maps.
- `server/` contains the WebSocket service, room management, origin checks,
  limits, dependency lock and setup instructions.
- `client/online/` contains connection handling, lobby UI, styles and version comparison.
- `config.js` and `config.json` contain client configuration.
- `scripts/extract-maps.js`, `scripts/validate-map.mjs` and
  `scripts/collision-loader.js` handle map export, validation and loading.
- `scripts/dev-web.cjs` and `scripts/check-online-ui.mjs` provide local
  serving and browser checks.
- `tests/online.test.mjs` and `integration/online.test.mjs` cover shared
  logic and the server flow.
- `index.html`, `js/game.js`, `scripts/build-www.js`,
  `scripts/native-back.js` and `package.json` connect the new screens and builds.
  `js/characters.js` is shared with the server to avoid a second character catalog.
- `.vercelignore` and `vercel.json` configure static deployment and config access.

## PC test

1. Install the existing root dependencies if needed with `npm ci`, then run
   `npm --prefix server ci`.
2. Run `npm run server` in one PowerShell window.
3. Run `npm run web` in another. Open `http://localhost:3000` in two tabs.
4. Select the online card in each tab. Create a room in the first tab and
   enter its code in the second. Try ready, settings, start and return.

## Phone on local Wi-Fi

Run `ipconfig` and find the PC's Wi-Fi IPv4 address. With the phone and PC on
the same network, open `http://PC-IP:3000/?server=ws://PC-IP:8080` on the phone,
replacing both occurrences of `PC-IP`. Use the same override on the PC if
needed. Allow Node through the Windows firewall on the private network when
prompted. The development override is accepted only on localhost and private
network hosts.

## Deployment configuration

Set `onlineServerUrl` in `config.json` to your Render service's
`wss://YOUR-SERVICE.onrender.com` address. Keep `minAppVersion` as
`1.0.0` until an update is required. `message` supplies the update notice.
The checked-in URL is empty until deployment. For localhost, `config.js`
defaults to the local server.

Before building the APK, set the website origin in PowerShell

~~~powershell
$env:GULIMAR_WEB_ORIGIN = 'https://YOUR-VERCEL-DOMAIN'
npm run sync
~~~

The build writes the absolute config URL into `www/config.js`. Without this
variable it uses a placeholder. The public config endpoint must allow the
Capacitor origin to fetch it. The server README lists Render settings.

## Verification

| Acceptance | Result |
| --- | --- |
| Server health and WebSocket flow | Pass, integration test |
| Unit, integration and map validation | Pass |
| Two-tab create, join and live lobby | Pass, headless Edge |
| Quick match and public/private listing | Pass, integration test |
| Host settings, kick, countdown and return | Pass, browser and integration tests |
| Team balance and swap restrictions | Pass, unit and integration tests |
| Host migration and empty room cleanup | Pass, unit and integration tests |
| Wrong version, invalid JSON, oversized messages, rate limit and origin 403 | Pass, integration test |
| Reconnect after server restart | Pass, headless Edge |
| 800×360 and 915×412 viewport overflow | Pass, headless Edge |
| Collision rectangle equality | Pass, unit test |
| Full manual touch and keyboard testing | Pending on devices |
| Capacitor asset copy and plugin sync | Pass, `npm run sync` |
| Vercel deployment and signed APK build | Pending deployment and Android build |

The web bundle contains `assets/`, `character/`, `client/`, `fonts/`,
`js/`, `maps/`, `shared/`, the styles, `index.html`, `config.js`,
`config.json`, `collision-loader.js` and `native-back.js`. Server and
development folders are excluded. Original modes 1 and 2 retain their
existing game logic. No full gameplay regression session was performed.
The 90-second initial wake timeout and actual Render cold start require
further real-network verification.

## Phase 2

First review the generated map points and deployment configuration. The next
phase can define the authoritative session lifecycle and synchronization
boundaries, with latency and reconnection tests before expanding the match.
