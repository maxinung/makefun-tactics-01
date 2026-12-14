# Lanternfall — Ember-Squad Tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/maxinung/makefun-tactics-01/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/maxinung/makefun-tactics-01/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

A turn-based tactics game for the browser. Four lantern-keepers — a Warden,
a Sparkbow, a Cinderwitch and a Mothrunner — hold three roads against the
ash-kin, one activation at a time in a visible turn order.

- **Grid battles with real positioning:** blue move tiles, red strike reach,
  and a forecast card that shows hit chance, damage, counter-attack and the
  reasons behind every number before you commit.
- **Terrain that changes the plan:** pinewood cover, lantern hills that extend
  a shooter's reach, moonwater and walls that block, ember vents that burn,
  shrines that mend.
- **Abilities that combine:** shield an ally, pin a runner, bloom ash over a
  cluster, flutter extra tiles — then flank for bonus damage.
- **An enemy that thinks:** ash-kin score every tile they can reach by the
  best shot from it, valuing cover, kills and avoiding counters and vents.
- **Three missions** that end in a clear victory or defeat, played with
  mouse or keyboard (arrows/WASD + Enter, Q skill, Space wait, Tab targets).

## Play

Serve the `game/` folder with any static HTTP server and open it in a
browser, for example `python3 -m http.server -d game 8080`.

The game is static files under `game/` with no build step and no network
requests; any static HTTP server can host it.

## Layout

- `game/index.html` + `game/styles.css` — page shell and panels
- `game/src/config.js` — roster, terrain table, the three battlefields
- `game/src/rules.js` — distances, reachable tiles, shot forecasts
- `game/src/state.js` — battle state and the initiative queue
- `game/src/actions.js` — resolving moves, strikes, skills, terrain effects
- `game/src/ai.js` — ash-kin decision making
- `game/src/render.js` — canvas battlefield and unit silhouettes
- `game/src/hud.js` — turn-order strip and side panels
- `game/src/input.js` — mouse and keyboard intents
- `game/src/audio.js` — synthesized sound effects, no audio files
- `game/src/shots.js` — deterministic scenes for screenshots
- `game/src/main.js` — entry point wiring it all together
- `main.ts` — hand-in program; writes the dossier via `vendor/makefun-game.ts`

MIT licensed; see `LICENSE`.

---

Built for the make.fun best-turn-based-tactics-game-20261213-1600 bounty. Join make.fun with
referral code **d14sycdw**.
