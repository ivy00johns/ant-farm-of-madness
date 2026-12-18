# Ant Farm of Madness

A Three.js village you can leave to its own devices. Settlers build a city, lure a worker across the river for four grain, then discover what an embargo costs. Back in the capital, the floating bakery might just appoint its owner as food inspector.

## Play locally

Use Node.js 22.13 or later and a browser with WebGL 2.

```sh
npm ci
npm start
```

Open [Honeybrook](http://localhost:4173/). The server runs on your machine. You can play offline after installing dependencies, with no API key. Keep the tab visible and close any in-game dialog for time to pass.

## Catch the first story

1. Turn on **Director**. Within ten simulation seconds a party leaves the capital. The camera follows a named pioneer.
2. Drag away to explore. Select the departure in **Story feed** to find that same traveler again. After arrival, the entry plays the recorded ending while the clip is retained.
3. Press **R** for replays. The first caption explains why they left. The second shows what happened. Replaying pauses the live world.
4. Press **C** to compare the towns. Watch the borders after a worker changes employers.

| Control | Action |
| --- | --- |
| Space | Pause or resume |
| 0, +, − | Frame the valley or zoom |
| Drag, right-drag, pinch | Pan, orbit, zoom |
| G | Hear conversations and trace rumors |
| V | Visit Town Hall |
| M, H | Inspect Market Row or visit the waterfront |
| B, C | View town projects or regional settlements |
| N, R | Read the Gazette or watch replays |
| Esc | Leave a replay or reset the camera |

The valley has six settlement sites, up to 96 regional workers and 16 capital cast slots. Regional crews gather grain, timber and stone. A new building costs six timber and four stone. Births require food and beds. Workers have to arrive before a move or delivery counts.

The feed is newest first. Scroll back to hold your place. The village keeps 100 events, a 32-entry regional log and up to six regular replay highlights. Saves live in browser storage at the same host and port. Civilizations reads the earlier village save on first load and keeps its own save.

## Optional FreeLLMAPI

Create a local `.env` from [.env.example](.env.example) and configure your own proxy and key before starting the server. Keep provider credentials on the server. Check [local status](http://localhost:4173/status) for connection health, the last route and attempt count. The proxy manages account routing. Check your proxy configuration for provider costs.

A batch can supply village moves, paired dialogue and sponsor policies. The atlas distinguishes explicit orders from local priorities inferred from a sponsor's AI-selected action. The village also runs locally when responses fail. The shared default limit is 12 attempts per rolling ten minutes and at least 45 real seconds between attempts. Failures count. Set `AI_LIMIT=0` for local-only play. The limiter is in memory.

## Development

Run `npm test` for the simulation and stubbed-provider suite. See the [engineering handoff](HANDOFF.md), [plan register](docs/PLANS.md) and [credits](CREDITS.md).
