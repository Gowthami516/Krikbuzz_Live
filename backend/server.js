import express from "express";
import cors from "cors";
import http from "http";
import dotenv from "dotenv";
import { pool } from "./config/db.js";
import authRoutes from "./routes/authRoutes.js";
import matchRoutes from "./routes/matchRoutes.js";
import engagementRoutes from "./routes/engagementRoutes.js";
import { setupWebSocket } from "./services/websocket.js";
import { startSimulator } from "./services/simulator.js";

dotenv.config();
const app = express();
app.use(cors({ origin: true }));
app.use(express.json());

app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
app.use("/api/auth", authRoutes);
app.use("/api/matches", matchRoutes);
app.use("/api/matches", engagementRoutes);

const server = http.createServer(app);
setupWebSocket(server);

const port = process.env.PORT || 5000;
await pool.query("SELECT 1");
server.listen(port, () => {
  console.log(`Krikbuzz API running on http://localhost:${port}`);
  startSimulator();
});
