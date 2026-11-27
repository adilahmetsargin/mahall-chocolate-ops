# Mahall Chocolate Ops Studio

**Plan the next farmers market and the short video that will promote it from one brief.**

Mahall Chocolate Ops Studio is a local-first operations dashboard for an artisan chocolate brand. An orchestrator turns a brief into a sequence of specialist tasks, and a 3D chocolate atelier shows how the work moves between agents. The demo runs with zero API keys and zero model-call costs.

## What you can do today

- **Plan a market run.** Edit stock, target quantities, prices, and unit costs for four sample chocolate products. Get prep quantities, unit margin, and a packing checklist.
- **Draft creative for the same product.** Get a visual direction, label copy, and a three-part content calendar.
- **Shoot the video yourself.** Get a timed shot list, hook, caption, and hashtags for Reels, TikTok, or Shorts. In a mixed brief, the content specialist uses the market plan to pick the product to feature.
- **Watch the handoff.** Four animated agents walk to their workstations as the selected task trace plays. Select a room to see the agent’s role and permitted operation. Replay earlier tasks in the atelier.
- **Inspect the gateway.** See the decisions behind each task. A publication request is blocked and logged, and its video draft remains available.

## Run it locally

Use Node.js 22.13+ on the Node 22 release line, or Node.js 24+.

```sh
npm ci
npm run build
npm start
```

Open [localhost:3001](http://127.0.0.1:3001). The Turkish-language UI opens with a sample catalog. Edit it in **Ürün kataloğu** and use **Görev konsolu** to try the example below. The atelier needs WebGL. The agent cards also provide keyboard access to agent details.

> Pazar için fıstıklı ve tuzlu bitter çikolataya üretim planı çıkar, bir etiket fikri ve 20 saniyelik bir Reel hazırla.

The sample catalog yields **34 units to prepare** across the two products. Open **Gateway günlüğü** to see Orchestrator → Market & Sales → Brand & Creative → Content. Add “sıraya al” to the brief to see the publication attempt blocked.

For frontend development, run `npm run api` and `npm run dev` in separate terminals and keep the API on port 3001. To configure the built app, copy `.env.example` to `.env`. Run `npm test` to check routing, market calculations, handoffs, and policy decisions.

## How it works

**React + Vite** renders the workspace. **Three.js** replays recorded task steps in the animated atelier. **Express** validates catalog edits, routes briefs with keyword rules, and checks specialist tool permissions through a deny-by-default gateway. **SQLite** stores the catalog and task results locally in `data/mahall.sqlite`. Saved results preserve the catalog values used at the time.

Drafts are template-based in the demo. The sample catalog uses USD. Unit margin uses retail price minus product and packaging cost, divided by retail price. Overhead can be included in the entered product cost.

## Milestones

- [x] Content workflow with a local task history and gateway trace
- [x] Interactive 3D atelier with animated task playback
- [x] Editable catalog, market calculations, creative briefs, and multi-agent handoffs
- [ ] Gateway controls with editable profiles, spending caps, and 429 failover
- [ ] Human approval queue for simulated publishing and price changes, plus conversation context controls
- [ ] Optional local inference and portfolio release
