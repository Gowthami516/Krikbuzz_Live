import { pool } from "../config/db.js";
import { ballCommentary } from "./aiService.js";
import { broadcast } from "./websocket.js";

const randomDelivery = () => {
  const n = Math.random();
  if (n < 0.04) return { runs: 0, wickets: 1, extra: null, legal: true };
  if (n < 0.13) return { runs: 0, wickets: 0, extra: "wide", legal: false };
  if (n < 0.18) return { runs: 0, wickets: 0, extra: "noball", legal: false };
  return { runs: [0,1,2,3,4,6][Math.floor(Math.random()*6)], wickets: 0, extra: null, legal: true };
};

export async function simulateBall(matchId = "demo") {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[last]] = await conn.query(
      "SELECT * FROM balls WHERE match_id=? ORDER BY seq DESC LIMIT 1 FOR UPDATE", [matchId]
    );
    const seq = (last?.seq || 0) + 1;
    const innings = last?.innings || 1;
    const legalBalls = last?.legal_balls || 0;
    const delivery = randomDelivery();
    const newLegalBalls = legalBalls + (delivery.legal ? 1 : 0);
    const overNumber = Math.floor(legalBalls / 6);
    const ballNumber = (legalBalls % 6) + 1;
    const totalRuns = (last?.total_runs || 0) + delivery.runs + (delivery.extra ? 1 : 0);
    const totalWickets = (last?.total_wickets || 0) + delivery.wickets;
    const ball = {
      match_id: matchId, seq, innings, over_number: overNumber, ball_number: ballNumber,
      runs: delivery.runs, extra_type: delivery.extra, wickets: delivery.wickets,
      total_runs: totalRuns, total_wickets: totalWickets, legal_balls: newLegalBalls
    };
    const [insert] = await conn.query(
      `INSERT INTO balls(match_id,seq,innings,over_number,ball_number,runs,extra_type,wickets,total_runs,total_wickets,legal_balls)
       VALUES(?,?,?,?,?,?,?,?,?,?,?)`,
      [ball.match_id,ball.seq,ball.innings,ball.over_number,ball.ball_number,ball.runs,
       ball.extra_type,ball.wickets,ball.total_runs,ball.total_wickets,ball.legal_balls]
    );
    await conn.commit();

    // AI is deliberately outside the transaction and never delays broadcast.
    broadcast(matchId, { type: "ball", ...ball, commentary: "Commentary generating..." });
    ball.commentary = await ballCommentary(ball);
    await pool.query("UPDATE balls SET commentary=? WHERE id=?", [ball.commentary, insert.insertId]);
    broadcast(matchId, { type: "commentary", seq, commentary: ball.commentary });
    return ball;
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}

export function startSimulator() {
  setInterval(() => simulateBall("demo").catch(err => console.error("Simulator:", err.message)), 2500);
}
