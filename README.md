# Apex Street Racing – multiplayer server

Node.js WebSocket server: rooms (2–8 players), 15 Hz state relay, server-timed results, leaderboard.

## Run locally
    npm install
    npm start          # listens on port 8080 (or $PORT)

## Deploy on Render.com (free)
1. Put these 3 files (server.js, package.json, README.md) in a new GitHub repository.
2. On render.com: New + → Web Service → connect that repository.
3. Runtime: Node. Build command: `npm install`. Start command: `npm start`. Plan: Free.
4. After deploy you get a URL like `https://apex-xxxx.onrender.com`.
   Your game server address is the same with wss:// → `wss://apex-xxxx.onrender.com`
5. Open `https://apex-xxxx.onrender.com` in a browser: it should say "Apex Street Racing server OK".

## Notes
- Free plans sleep after ~15 min idle; the first player waits ~1 minute for the server to wake up.
- leaderboard.json is stored on the server disk; on free plans it is reset when the service restarts/redeploys. Use a database for permanent leaderboards.
- Players’ car positions are reported by each player’s browser (client-authoritative); finish times are measured by the server.
