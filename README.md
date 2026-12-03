# Injured & Destroyed

A real-time two-player hidden-information deduction game built with a **Notebook Paper** UI, React, Vite, TypeScript, Tailwind CSS, Framer Motion, Node.js, and Socket.io.

## Project Structure

```
.
├── shared/   # Pure TypeScript types, 12x10 coordinate helpers, and deterministic rules engine
├── server/   # Authoritative Node.js + Express + Socket.io game server & room manager
├── client/   # React + Vite + Tailwind + Framer Motion Notebook Paper frontend
└── vitest.config.ts
```

## Quick Start (Local Development)

Prerequisites: Node.js 20+ (tested on Node 26) and npm 10+.

```bash
# 1. Install all workspace dependencies
npm install

# 2. Run shared compiler watch, Socket.io server (port 3001), and Vite client (port 5173)
npm run dev
```

Open `http://localhost:5173` in two browser windows (or a normal + incognito window) to create a room, share the 5-character code or invite link, and play!

## Scripts

- `npm run dev` — Starts `shared` TS watch, `server` (`http://localhost:3001`), and `client` (`http://localhost:5173` with WebSocket proxy to `:3001`).
- `npm test` — Runs the Vitest unit test suite for `shared` rules and `server` Socket.io integration tests.
- `npm run typecheck` — Typechecks `shared`, `server`, and `client`.
- `npm run build` — Compiles `shared`, `server`, and production `client` assets (`client/dist`).
- `npm start` — Starts the compiled production server (`server/dist/index.js`).

## Rules Summary

- **Board:** 12 columns (`1–12`) &times; 10 rows (`A–J`). 8-directional adjacency (including diagonals).
- **Units:** 8 single-cell units per player (`2 Submarines`, `2 Tanks`, `2 Firefighters`, `2 Armies`). Adjacency between own units is allowed.
- **Calling:**
  - Hitting a living unit **destroys** it and grants an **Extra Turn**.
  - Every call also checks all 8 neighbors for remaining **living** units (and unrevealed decoys) and lists each **injured type once** (never counts).
  - Destroyed units never emit signals again.
- **Optional Tactical Abilities (each once per game, costs your turn):**
  - **Submarine Relocate:** Move a living Submarine 1 cell in any of 8 directions to an empty cell uncalled by your opponent. Automatically wipes all `Submarine`-tagged notes from the opponent's Rough Grid.
  - **Tank Scan:** Requires a living Tank. Pick a row or column; returns only `"Something here"` or `"Nothing here"` (real living units only; decoys excluded).
  - **Mine:** Place on any empty, uncalled cell. Emits no injury signals; if triggered by opponent, they skip 1 normal turn (no stacking even on an extra turn).
  - **Decoy:** Disguise as any unit type on an empty cell where **both** the cell and all 8 neighbors are uncalled. Emits injured signals until directly called (`"Decoy!"`).

## Deployment

### Option A: Split Deployment (Client on Vercel / Netlify + Server on Render / Railway)

1. **Deploy `server/` (Render or Railway):**
   - Root directory: repository root (uses workspaces).
   - Build Command: `npm install && npm run build -w shared && npm run build -w server`
   - Start Command: `npm run start -w server`
   - Environment variables:
     - `PORT`: provided automatically by host (fallback `3001`)
     - `CLIENT_ORIGIN`: your deployed frontend URL (e.g. `https://injured-destroyed.vercel.app`)
2. **Deploy `client/` (Vercel or Netlify):**
   - Build Command: `npm install && npm run build -w shared && npm run build -w client`
   - Output Directory: `client/dist`
   - Environment variable:
     - `VITE_SERVER_URL`: your deployed backend URL (e.g. `https://injured-destroyed-api.onrender.com`)

### Option B: Single-Host Deployment (Render Free Web Service)

The included `render.yaml` configures a single free Node web service named `injured-and-destroyed`:

- **Build Command:** `npm install --include=dev && npm run build`
- **Start Command:** `npm start`
- **Health Check Path:** `/health`
- **Environment Variables:**
  - `NODE_ENV=production`
  - `NODE_OPTIONS=--max-old-space-size=460`
  - `CORS_ORIGIN=https://injured-and-destroyed.onrender.com`
  - `SITE_URL=https://injured-and-destroyed.onrender.com`

The Express server serves `client/dist` as static files with an `index.html` fallback and handles `/socket.io` WebSocket traffic on the same origin.

## Architecture Note (Bot Readiness)

All game state transitions live purely in `shared/src/rules.ts` (`applyIntent`, `projectStateForPlayer`, `randomizePlacements`). A future AI bot (or the built-in Play vs Bot mode in `shared/src/bot.ts`) plugs into `server/src/roomManager.ts` as a virtual player slot receiving `ClientGameView` and dispatching `GameIntent` actions through `applyIntent`.

## Limitations

- **In-memory room storage:** Active rooms, unit placements, and player tokens are stored in memory inside `server/src/roomManager.ts`. If the server process restarts or crashes, active matches cannot be resumed (`room:rejoin` clears the stale session and displays a "Game lost" notice in the lobby).


