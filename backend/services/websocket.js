import { WebSocketServer, WebSocket } from "ws";
import { pool } from "../config/db.js";

const clients = new Map(); // matchId -> Set<WebSocket>

export function setupWebSocket(server) {
  const wss = new WebSocketServer({ noServer: true });

  server.on("upgrade", async (request, socket, head) => {
    const url = new URL(request.url, "http://localhost");
    if (url.pathname !== "/ws") return socket.destroy();
    const matchId = url.searchParams.get("matchId") || "demo";
    const since = Math.max(0, Number(url.searchParams.get("since") || 0));
    wss.handleUpgrade(request, socket, head, async ws => {
      if (!clients.has(matchId)) clients.set(matchId, new Set());
      clients.get(matchId).add(ws);
      ws.on("close", () => clients.get(matchId)?.delete(ws));
      try {
        // Register first, then replay. The client deduplicates by seq; this closes the
        // replay/live race without losing a delivery.
        const [missed] = await pool.query(
          "SELECT * FROM balls WHERE match_id=? AND seq>? ORDER BY seq ASC", [matchId, since]
        );
        for (const ball of missed) {
          if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: "ball", ...ball }));
        }
      } catch {
        ws.close(1011, "Replay failed");
      }
    });
  });
  return wss;
}

export function broadcast(matchId, message) {
  const payload = JSON.stringify(message);
  for (const ws of clients.get(matchId) || []) {
    if (ws.readyState === WebSocket.OPEN) ws.send(payload);
  }
}
