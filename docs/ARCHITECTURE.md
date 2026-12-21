# Guli Mar architecture

## Source layout

| Directory | Responsibility |
| --- | --- |
| `client/runtime/` | Main Canvas game loop and offline runtime |
| `client/characters/` | Character catalog, biographies and Canvas artwork |
| `client/maps/` | Authored map catalog and scenery rendering |
| `client/controls/` | Touch control layout editor |
| `client/profile/` | Local preferences and saved player identity |
| `client/progress/` | Local match history and achievements |
| `client/styles/` | Base, menu and responsive styles |
| `client/online/` | Online UI and game scene adapter |
| `shared/` | Data and utilities shared by client and server |
| `server/` | Multiplayer server |
| `maps/` | Map JSON used by the runtime |
| `art/characters/reference/` | Source reference sheets, excluded from web builds |
| `assets/`, `fonts/` | Runtime images and fonts |
| `scripts/`, `tests/`, `integration/` | Build tools and automated checks |

## Loading and ownership

`index.html` loads the classic catalogs, artwork, preferences and styles before
`client/bootstrap.js`. The bootstrap loads the online scene adapter, main game
runtime and touch layout editor in order. The online UI is an ES module.
Classic scripts expose their existing globals for compatibility with the game
runtime. The shared character entry imports the same catalog for server use.

The main game runtime still contains rendering, input and match orchestration.
Extract further independent subsystems behind explicit interfaces as they
change. Preserve script order and saved preference keys during migrations.

## Builds

`npm run web` serves the source tree. `npm run build:www` copies runtime
directories into the generated `www/` bundle. `npm run sync` then syncs that
bundle with Capacitor. Edit source files rather than generated Android assets
or `www/`. Reference sheets remain outside the runtime bundle.
