# Freebuff handoff · Civilizations v2

This is the standalone [Ant Farm of Madness](https://github.com/ivy00johns/ant-farm-of-madness) source release. See [README](README.md) for controls and [the plan register](docs/PLANS.md) for the next task.

## Follow a story

Turn on Director. A party heads out before ten simulation seconds have passed. The observer can break away, click the departure to resume following the matching trip, then revisit the outcome while the film is available. The camera centers on the moving pioneer or recruited worker. A recruitment costs four grain and closes the previous employer's border for 48 simulation seconds. The arrival line checks whether the embargo still applies. Three farm approaches now skirt the fences. Very busy frames can still obscure a traveler behind scenery.

In civilizations.js the stable trip key is regional actor ID plus departure time and destination. Do not use a capital cast index. The 18-second regional feed gate and 32-entry regional log remain. The latest arrival can trigger a recording even if the feed is cooling down. replay.js retains one recent regional ending within the six regular highlights, samples moving actors and interpolates their recorded coordinates. Old clips fall back to town framing. A stale feed entry falls back to visiting the town after clip eviction.

## Boundaries

- Capital residents use 16 stable slots. The realm has up to 96 additional workers across six fixed sites. Call grow(w) then settle(w) in headless tests. Keep old saves readable. The browser uses civilizations1, civ1SaveN and civ1FilmsN, with a legacy village import.
- Game time advances in the foreground. Dialogs and replays hold time. During restart and world switching the old animation loop stops before the new world is installed.
- FreeLLMAPI sponsors choose V0 harvest, V1 build, V2 trade, V3 recruit or V4 embargo inside the ordinary batch. The simulation checks the sponsor and revision. Separate explicit orders from local responses to AI-selected actions. No additional model requests or speech slots are used for regional stories.
- Retain numeric prompts, private whispers, speech gates, retry backoff and the shared limiter. Check /status before starting a server. The default is 12 attempts in ten minutes with a 45-second minimum gap. Avoid resetting it. Use AI_LIMIT=0 in browser checks. Never commit credentials, saves, dependency trees or captured sessions.

## Verification and transfer

Use Node 22.13+ and npm ci. Run npm test for the simulation, HTTP test double, save, timing and camera checks. The Playwright script uses one headless Chromium instance, an isolated profile and no provider requests. Run an isolated server with AI_LIMIT=0 PORT=4187 node server.js and use node tests/watch.mjs in another terminal. Install Playwright Chromium first if needed. Captures stay in an ignored directory.

During development, restarting twice exposed a frame reading an incomplete harbor. After the fix, the same browser completed the restart, pause, manual camera release, follow, rewind and return sequence and touch checks at 390 × 844, 844 × 390 and 1024 × 600 without further exceptions. The original interactive runner retained earlier errors in its cumulative assertion. The revised per-run reporting still needs a fresh independent run. Physical phone performance and live AI quality were not evaluated in this release.

Run python3 handoff.py to produce a new numbered source archive. It excludes installed dependencies and local configuration. The earlier game, research, demo recordings and private test output are outside this repository.
