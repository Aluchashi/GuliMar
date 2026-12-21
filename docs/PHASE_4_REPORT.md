# Phase 4 — Flag, scoring, win condition and end screen (solo first)

## Rules implemented (values in `FLAG` in `shared/config.js`)

- One Bangladesh flag sits at `flagSpawn` from `maps/<id>.json`.
- A living, non-protected player (2 s spawn protection blocks pickup) who touches
  the flag (42 × 52 px box) picks it up and carries it above the head.
- The carrier earns 1 point per second held. In solo the point is their own.
- The carrier moves 10% slower and burns jetpack fuel 30% faster (client movement
  follows the server flag state; the server only sends the public bits).
- Killing the flag carrier gives 5 points; a normal kill gives 1 point.
- If the carrier dies or disconnects, the flag drops at their position.
  The player who dropped it cannot pick it up again for 1.5 s.
  If nobody picks it up for 12 s the flag returns to `flagSpawn`.
- Win: first to the room score limit (`scoreLimit`, 100/200/300), or the highest
  score when time runs out. A tie at the top at time-up starts sudden death:
  the next point (kill or flag second) ends the match.
- Respawn (3 s, 2 s protection) picks the spawn farthest from living players and
  from a flag that sits at a fixed spot.

## Messages (protocol stays version 2)

- Server → client: `flag_event` (taken/dropped/returned), `match_info` (4 Hz:
  end time, sudden-death flag, flag state, score rows `[slot, score, kills,
  deaths, holdMs]`), `match_end` (winner, team, sudden, reason, score rows).
- `match_state` gained an optional `sudden` field.
- Client → server: `rematch` (host only; marks everyone ready and starts the
  5 s countdown again from the results screen).
- Snapshot flags now carry: bit 4 dead, bit 5 protected, bit 6 carrying flag.

## Client

- World: flag drawn at its spot (bobbing gold ring when dropped), above the
  carrier's head when carried; carrier has a glowing marker; HP bar and
  protection ring unchanged.
- HUD: timer (or “সাডেন ডেথ!”), flag status line (“পতাকা ঘরে আছে” /
  “পতাকা বাহক: নাম” / “পতাকা পড়ে আছে · N সে.”), own points / target, top-3
  scores, and an arrow towards the flag (edge arrow when off-screen, marker
  above the flag when on-screen; hidden while you carry it).
- End screen: winner line, ranking table (portrait, name, points, kills, deaths,
  flag hold time), MVP star, host button “আবার খেলি”, button “লবিতে ফিরি”.
  The table stays visible while the room returns to the lobby until the host
  starts a rematch or the player goes back to the lobby.

## Tests run

| Check | Result |
| --- | --- |
| `npm test` (29 tests incl. new `tests/flag.test.mjs`) | Pass |
| `node --test integration/online.test.mjs` | Pass |
| `npm run maps:validate` | Pass |
| `npm run build:www` | Pass |
| Browser two-tab match and result screen | Not verified (Edge CDP timeout in this environment) |

## Known gaps

- Team scoring, auto-balance and friendly fire are Phase 5. In team mode now the
  flag point goes to the carrier's own score row and kills count personally.
- Mid-match join, reconnect, host migration, preset chat are Phase 5.
- “MVP” is the top row of the ranking (points, then kills).
- The results table shows points, kills, deaths and flag hold time; team column
  comes with Phase 5.
