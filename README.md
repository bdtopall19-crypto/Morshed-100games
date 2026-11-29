# MD MORSHED CASINO V4.3 — AI + Node.js Multiplayer

A free-play browser game lobby served by **Node.js + Express + Socket.IO**. The same Node.js service serves the website and its real-time multiplayer socket endpoint.

## Run on Android / computer locally
1. Install Node.js 18 or newer (Node.js 22 is also supported).
2. Extract this ZIP.
3. Open a terminal in the `MD_MORSHED_CASINO` folder.
4. Run `npm install`.
5. Run `npm start`.
6. Open `http://localhost:3000`.
7. To test multiplayer, open the same address in two browser tabs, create a room in one and join with its room code in the other.

## Deploy online with Render
1. Upload the complete `MD_MORSHED_CASINO` folder to a GitHub repository (not only the `public` folder).
2. Sign in to Render and choose **New + → Blueprint**; connect that repository.
3. Render reads `render.yaml`. Confirm the service and deploy it.
4. Wait until the service is Live. Open its `https://...onrender.com` address.
5. Share that same URL with friends. Create a room and send them the 5-character room code.
6. Keep the Node service running. Free hosting may sleep when inactive, so the first connection can take a little time.

The server serves both the website and Socket.IO at the same origin. Do not set `CLIENT_ORIGIN` when using this single-service setup. If you host the frontend separately, set `CLIENT_ORIGIN` to the exact frontend origin(s), comma-separated.

## AI setup (required for live AI chat)
1. Create an API key with your AI provider account.
2. In Render, open your Web Service → Environment → Add Environment Variable.
3. Add `OPENAI_API_KEY` as the key and your secret API key as the value. Never paste it into `public/app.js`, HTML, GitHub, or a screenshot.
4. Optionally set `OPENAI_MODEL` (default: `gpt-4o-mini`).
5. Save and redeploy. Check `/api/ai/status`; `enabled: true` means the server sees the key.
6. In a game room, send `/ai আপনার প্রশ্ন` to the assistant.

The AI chat uses the OpenAI-compatible Chat Completions API from the Node.js server. API usage may incur provider charges. Without the environment key, AI chat reports that setup is missing; it does not pretend to be live AI.

## AI features and limitations
- Bengali AI Chat Assistant with current game/status context (requires `OPENAI_API_KEY`).
- Tic Tac Toe AI opponent with Easy, Medium and Hard difficulty. Hard uses minimax; Easy/Medium allow weaker random moves.
- For other games, AI chat can explain rules and give tips, but dedicated AI opponents for all 107 catalogue/table entries are not implemented. Each game needs its own legal-action/game-engine adapter.

## What is implemented
- Node.js HTTP server with Express and Socket.IO.
- `/health` endpoint for hosting health checks.
- Room create/join, up to four players per room, room updates, chat, host handoff and explicit leave-room cleanup.
- Shared multiplayer prototype round/scoreboard for the 100 mini-catalogue entries.
- Server-synchronized actions for the supported demo table games: Tic Tac Toe, basic Ludo, basic Chess movement, Blackjack demo, Poker card-deal demo, Slots and Roulette.

## Important limitations
- The 100 catalogue entries are **not 100 fully implemented individual multiplayer games**. The mini entries currently share a generic round/score prototype.
- Chess, Ludo, Poker and Blackjack are simplified demos, not complete competitive game engines.
- Demo Coins are stored in each browser's `localStorage`; balances are not secure, shared or authoritative.
- This is free-play only. No deposits, withdrawals, cash-out or real-money betting are implemented.
- Before a public production launch, add authentication, persistent database storage, rate limiting, monitoring, stricter CORS/origin configuration and per-game server-side validation.

## Environment
- `OPENAI_API_KEY`: secret API key for AI chat (set only in hosting environment).
- `OPENAI_MODEL`: optional model name; defaults to `gpt-4o-mini`.
- `PORT`: provided by the hosting platform; defaults to `3000` locally.
- `CLIENT_ORIGIN`: optional comma-separated allowed frontend origins when frontend and Node service are hosted separately.
