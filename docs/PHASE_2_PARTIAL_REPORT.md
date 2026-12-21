# Phase 2 partial report

## Completed

- `shared/clock.js` estimates server time using a monotonic local clock,
  low-RTT samples and gradual adjustment for small changes.
- `client/online/net.js` sends the initial eight-ping burst, continues
  with periodic pings and repeats the burst when the page becomes visible.
- `client/online/clock-debug.js` displays clock metrics in the online lobby
  when `?debug=net` is present. The countdown uses the estimated server time.
- `client/online/interpolation.js` provides standalone timestamped 2D sample
  interpolation, bounded extrapolation and gradual delay adjustment.
- `tests/clock-interpolation.test.mjs` tests these utilities with synthetic data.

## Verification

| Check | Result |
| --- | --- |
| Unit tests | Pass |
| Existing Phase 1 integration tests | Pass |
| Synthetic clock offset error under 10 ms | Pass, 2 ms in the tested latency model |
| Two-tab lobby and reconnect smoke test | Pass |
| Web bundle copy | Pass |
| Live movement in the game scene | Not implemented or tested |
| Network simulation and full game metrics | Not implemented |
| 16-client movement throughput and tick timings | Not measured |
| Online respawn and waiting lifecycle | Not implemented |
| Full APK build and device testing | Not performed |

The interpolation utility is not connected to game rendering. The requested
weapon-specific synchronization and combat-related detection were not
implemented. No speed limits were derived. Phase 2 remains incomplete.

## Try the clock display

Run `npm run server` and `npm run web` in separate PowerShell windows.
Open `http://localhost:3000/?debug=net`, select the online mode and expand
**Network clock**. The existing lobby remains available in another tab.
For local Wi-Fi instructions, see `docs/PHASE_1_REPORT.md`.
