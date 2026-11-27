# Mahall Chocolate Ops Studio

A local-first operations dashboard for an artisan chocolate business. The first milestone turns a content brief into a phone-shootable short-video draft and shows the agent delegation and gateway decisions that produced it.

## Run locally

Use Node.js 22.13+ on the Node 22 release line, or Node.js 24+.

```sh
npm ci
npm run build
npm start
```

Open http://127.0.0.1:3001. The app listens on loopback and stores task history in `data/mahall.sqlite`. The demo requires zero API keys.

For live frontend development, run `npm run api` and `npm run dev` in separate terminals with the default API port. Use the URL printed by Vite. For local server configuration, copy `.env.example` to `.env`. A custom `PORT` only changes the Express server port. Use the built app on that port.

Run `npm test` to verify routing and publishing denial.

## Try the first workflow

1. Choose a sample brief or enter a product, gram weight, platform, and duration.
2. Run the task. Open the agent cards to inspect their scopes.
3. Review the hook, shot list, caption, hashtags, and gateway trace.
4. Add “sıraya al” to a video brief and run it again. The draft is saved and the publish attempt is blocked and logged.
5. Refresh the page and select an earlier brief from the task history.

## Interactive 3D atelier

Select a room or its label to inspect the agent. The two enabled agents patrol their rooms. During trace playback, the agent walks to its workstation and works until its recorded step ends. Running a brief or selecting a previous task starts playback. Use “Akışı yeniden oynat” to replay them. The agent cards remain available when WebGL is unavailable.

The four rooms use procedural Three.js geometry with an orthographic camera. The atelier reads the existing task trace from the local API.

## Architecture

React + Vite presents the workspace. Express owns request validation, deterministic demo routing, and the deny-by-default tool check. SQLite persists the task with its trace. Demo drafts use templates and recognize a small set of Turkish and English intent keywords.

## Milestones

- **01 · Content workflow** — React workspace, content agent, routing, deny-by-default seed policy and persistent task history.
- **3D atelier** — four interactive rooms and task trace playback.
- **02 · Market and brand workflows** — editable sample catalog, cost and margin calculations, creative briefs, and sequential handoffs.
- **03 · Gateway controls** — editable agent profiles, model and tool permissions, budget accounting and deterministic 429 failover.
- **04 · Human approval and context** — preview and approve or reject specific mocked actions, prevent duplicate execution, summarize or start a new conversation.
- **05 · Optional inference and portfolio release** — try local inference, add an opt-in Gemini backend adapter if useful, capture screens, and document design tradeoffs.

Each milestone gets a reviewable commit and a runnable demo.
