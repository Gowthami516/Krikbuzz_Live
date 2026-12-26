import { Router } from "express";
import { pool } from "../config/db.js";
import { auth } from "../middleware/authMiddleware.js";
import { moderateChat } from "../services/aiService.js";
import { broadcast } from "../services/websocket.js";

const router = Router();
const recentMessages = new Map();

router.post("/:id/predictions", auth, async (req, res) => {
  const { innings, over, bucket } = req.body;
  if (![1,2].includes(Number(innings)) || !Number.isInteger(Number(over)) ||
      !["0-5","6-10","11+"].includes(bucket))
    return res.status(400).json({ message: "Invalid prediction" });

  const [[latest]] = await pool.query(
    "SELECT innings, legal_balls FROM balls WHERE match_id=? ORDER BY seq DESC LIMIT 1", [req.params.id]
  );
  const currentOver = latest ? Math.floor(latest.legal_balls / 6) : 0;
  const currentInnings = latest?.innings || 1;
  if (Number(innings) !== currentInnings || Number(over) !== currentOver)
    return res.status(409).json({ message: "Predictions are locked once the over starts" });

  try {
    await pool.query(
      "INSERT INTO predictions(match_id,user_id,innings,over_number,bucket) VALUES(?,?,?,?,?)",
      [req.params.id, req.user.id, innings, over, bucket]
    );
    res.status(201).json({ message: "Prediction saved" });
  } catch (e) {
    res.status(e.code === "ER_DUP_ENTRY" ? 409 : 500).json({ message: e.code === "ER_DUP_ENTRY" ? "You already predicted this over" : "Could not save prediction" });
  }
});

router.get("/:id/leaderboard", async (req, res) => {
  const [rows] = await pool.query(
    `SELECT u.id,u.name, SUM(p.points) AS points
     FROM predictions p JOIN users u ON u.id=p.user_id
     WHERE p.match_id=? GROUP BY u.id,u.name ORDER BY points DESC,u.name ASC LIMIT 50`,
    [req.params.id]
  );
  res.json({ leaderboard: rows });
});

router.post("/:id/chat", auth, async (req, res) => {
  const text = String(req.body.text || "").trim();
  if (!text || text.length > 500) return res.status(400).json({ message: "Message must be 1–500 characters" });
  const now = Date.now();
  const history = (recentMessages.get(req.user.id) || []).filter(t => now - t < 10000);
  if (history.length >= 5) return res.status(429).json({ message: "Maximum 5 messages per 10 seconds" });
  if (!(await moderateChat(text))) return res.status(422).json({ message: "Message blocked by moderation" });
  history.push(now); recentMessages.set(req.user.id, history);

  const [result] = await pool.query(
    "INSERT INTO chat_messages(match_id,user_id,name,text) VALUES(?,?,?,?)",
    [req.params.id, req.user.id, req.user.name, text]
  );
  const message = { id: result.insertId, matchId: req.params.id, userId: req.user.id, name: req.user.name, text, createdAt: new Date().toISOString() };
  broadcast(req.params.id, { type: "chat", message });
  res.status(201).json({ message });
});

export default router;
