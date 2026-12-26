import { Router } from "express";
import { pool } from "../config/db.js";
import { auth, adminOnly } from "../middleware/authMiddleware.js";
import { answerMatchQuestion } from "../services/aiService.js";
import { simulateBall } from "../services/simulator.js";

const router = Router();

router.get("/", async (_req, res) => {
  const [matches] = await pool.query("SELECT * FROM matches ORDER BY created_at DESC");
  res.json({ matches });
});

router.get("/:id/balls", async (req, res) => {
  const since = Math.max(0, Number(req.query.since || 0));
  const [balls] = await pool.query(
    "SELECT * FROM balls WHERE match_id=? AND seq>? ORDER BY seq ASC",
    [req.params.id, since]
  );
  res.json({ balls });
});

router.post("/:id/simulate", auth, adminOnly, async (req, res) => {
  const ball = await simulateBall(req.params.id);
  res.status(201).json({ ball });
});

router.post("/:id/ask", auth, async (req, res) => {
  const question = String(req.body.question || "").slice(0, 500);
  if (!question.trim()) return res.status(400).json({ message: "Question required" });
  const [balls] = await pool.query(
    "SELECT innings,over_number,ball_number,runs,extra_type,wickets,total_runs,total_wickets,legal_balls FROM balls WHERE match_id=? ORDER BY seq",
    [req.params.id]
  );
  const facts = {
    ballCount: balls.length,
    score: balls.at(-1) ? { runs: balls.at(-1).total_runs, wickets: balls.at(-1).total_wickets } : { runs: 0, wickets: 0 },
    balls
  };
  res.json({ answer: await answerMatchQuestion(question, facts) });
});

export default router;
