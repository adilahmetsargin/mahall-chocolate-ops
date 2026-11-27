# Mahall Chocolate Ops Studio

**Plan your next farmers market. Turn your phone footage into the Reel that promotes it.**

Mahall Chocolate Ops Studio is a local-first operations dashboard for an artisan chocolate brand. An orchestrator turns a brief into a sequence of specialist tasks, and a 3D chocolate atelier shows how the work moves between agents. Media Studio turns your own clips and photos into ready-to-download social exports. Everything runs locally with zero API keys and zero model-call costs.

## What you can do today

- **Start in the agent office.** The home screen opens on the 3D atelier with pending approvals and recent gateway activity. Use the navigation to open Team, Task Console, Media Studio, Approvals, Gateway, or Catalog. Open an agent profile from its room or from Team.
- **Export real media.** Trim, reorder, and crop clips into a vertical Reel. Download the MP4, a Story or Reel cover, and a portrait feed photo. A photo-only timeline works too.
- **Plan a market run.** Edit stock, target quantities, prices, and unit costs for four sample chocolate products. Get prep quantities, unit margin, and a packing checklist.
- **Draft creative for the same product.** Get a visual direction, label copy, and a three-part content calendar.
- **Shoot the video yourself.** Get a timed shot list, hook, caption, and hashtags for Reels, TikTok, or Shorts. In a mixed brief, the content specialist uses the market plan to pick the product to feature.
- **Watch the handoff.** Four agents sit at their workstations. The active agent works at their desk as the selected task trace plays. Select a room to see the agent’s role and permitted operation. Replay earlier tasks in the atelier.
- **Review actions before they run.** Approve or reject simulated publishing and local catalog price changes. Compact the conversation or start a new one without losing task history.
- **Inspect the gateway.** Edit agent profiles, enforce per-agent budget caps, and replay a simulated provider outage. See blocked operations and successful failovers in the audit trail.

## Run it locally

Use Node.js 22.13+ on the Node 22 release line, or Node.js 24+.

```sh
npm ci
npm run build
npm start
```

Open [localhost:3001](http://127.0.0.1:3001). The agent office is the home screen. Each workspace has its own direct link, such as [Media Studio](http://127.0.0.1:3001/#media). The app opens with a sample catalog. Edit it in **Product catalog** and use **Task console** to try the example below. The atelier needs WebGL. The agent cards also provide keyboard access to agent details.

> For the farmers market, create a prep plan for pistachio and salted dark chocolate, a label concept, and a 20-second Reel.

The sample catalog yields **34 units to prepare** across the two products. Open **Task trace** to see Orchestrator → Market & Sales → Brand & Creative → Content. Add “schedule the Reel” to send its caption and platform to the approval queue.

### Try Media Studio

Install **FFmpeg and FFprobe** for media exports. On macOS with Homebrew:

```sh
brew install ffmpeg
ffmpeg -version
ffprobe -version
```

Restart the app after installation. If the binaries are installed outside your PATH, set `FFMPEG_PATH` and `FFPROBE_PATH` in `.env`. An FFmpeg build with H.264 encoding is required. Adding an on-screen title also requires the `drawtext` filter.

1. Open **Media Studio** and add up to six phone clips or photos. Use MP4, MOV, WebM, JPEG, PNG, or WebP, up to 48 MB per file.
2. Adjust clip order, trim points, and crop. The default edit shares a 15-second target across the timeline and keeps the source audio. Short footage can produce a shorter Reel.
3. Add an optional cover photo or choose a timestamp. Without either, Studio uses the first timeline photo or a middle frame from the Reel.
4. Select **Render exports**. Preview and download the **1080 × 1920 H.264 Reel**, **1080 × 1920 JPEG cover**, and **1080 × 1350 JPEG feed photo**.

Uploaded source copies are temporary. Exports are saved in `data/media/` and the latest 12 appear in the panel after refresh. Use **Delete local files** to remove an export from the app. Each render creates one Reel and two photos. The editor uses your clip order and trim points, then distributes the target duration across the selected footage. Automatic visual highlight selection is a future feature.

### Türkçe hızlı başlangıç

Projeyi kendi bilgisayarında yukarıdaki adımlarla çalıştır. Panelin sağ üstünden **Türkçe** seç. **Medya Stüdyosu**’na iki kısa telefon klibi ve bir ürün fotoğrafı ekle. **Çıktıları oluştur** düğmesiyle bir dikey MP4, kapak görseli ve gönderi fotoğrafı al. Bir çekim planı denemek için **Görev konsolu**’na “Fıstıklı çikolata için 15 saniyelik Reel hazırla” yaz.

### Try the Gateway

1. Select an agent room or card in **Agent office** to edit its primary and fallback models, daily and monthly credit caps, and tool allow-list.
2. In **Task console**, enter “Draft a Reel for pistachio chocolate.” Open **Demo controls** and select **Content & Short Video** for the HTTP 429 simulation.
3. Run the task. The primary model returns a simulated 429, then Demo Light completes the draft for one credit. **Gateway monitor** shows spending and both events. Filter the audit trail to **HTTP 429**, **Successful failovers**, or **Blocked**.
4. Set the Content agent’s daily cap to **0** and run another brief to see the budget cutoff. Restore the original cap after the demo. You can also uncheck the draft tool to test deny-by-default enforcement.

Demo Standard costs two simulated credits per successful call and Demo Light costs one. Each model attempt checks the agent’s remaining budget before execution. A 429 consumes zero credits in this demo. Daily and monthly windows follow the America/Detroit calendar. Agent instructions are saved for future model integrations. The local provider uses deterministic templates.

### Try the approval queue and conversation controls

1. Run “Draft and schedule a Reel for pistachio chocolate.” The **Approval queue** shows the platform and exact caption with status **Pending approval**. Approving records a local simulation.
2. Run “Set the price of pistachio chocolate to $5.00.” Review the old and new USD prices. Approval updates the local catalog once. If the underlying product or price changes before review, the request becomes stale.
3. Run “Draft a TikTok for the same product.” **Conversation context** retains the latest product reference. **Summarize context** compacts up to five recent task references into a bounded summary. **New conversation** clears the summary and product reference. Previous task history and approval requests remain accessible.

For frontend development, run `npm run dev:api` and `npm run dev` in separate terminals and keep the API on port 3001. The development API restarts when backend source changes. If Gateway asks for an updated API, stop the previous API process, start the current version from the project folder, and reload the page. To configure the built app, copy `.env.example` to `.env`. Run `npm test` to check routing, market calculations, handoffs, budget cutoffs, and policy decisions. With FFmpeg installed, the test suite also generates and probes real MP4 and JPEG exports.

## How it works

**React + Vite** renders the workspace. **Three.js** replays recorded task steps in the animated atelier. **Express** validates catalog edits, routes briefs with keyword rules, and checks specialist tool permissions through a deny-by-default gateway. **SQLite** stores the catalog, task results, agent profiles, gateway events, approval decisions, and conversation context locally in `data/mahall.sqlite`. Saved results preserve the catalog values used at the time. **FFmpeg and FFprobe** inspect and render media through a separate local Express route.

The header language selector switches the interface and new template-based drafts between English and Turkish. The preference is saved in the browser. Previously saved drafts and user-entered text retain their original language. The sample catalog uses USD. Unit margin uses retail price minus product and packaging cost, divided by retail price. Overhead can be included in the entered product cost.

## Milestones

- [x] Content workflow with a local task history and gateway trace
- [x] Interactive 3D atelier with animated task playback
- [x] Editable catalog, market calculations, creative briefs, and multi-agent handoffs
- [x] Media Studio with local Reel, cover, and feed exports
- [x] Gateway controls with editable profiles, hard credit caps, and simulated 429 failover
- [x] English and Turkish interface and draft templates
- [x] Human approval queue for simulated publishing and local price changes, plus conversation context controls
- [ ] Optional local inference and portfolio release
