import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { pool } from "../config/db.js";

const router = Router();

router.post("/signup", async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password || password.length < 8)
      return res.status(400).json({ message: "Name, valid email and password (8+ chars) required" });
    const role = email.toLowerCase() === process.env.ADMIN_EMAIL?.toLowerCase() ? "admin" : "fan";
    const hash = await bcrypt.hash(password, 12);
    const [result] = await pool.query(
      "INSERT INTO users(name,email,password_hash,role) VALUES(?,?,?,?)",
      [name, email.toLowerCase(), hash, role]
    );
    const user = { id: result.insertId, name, email: email.toLowerCase(), role };
    const token = jwt.sign(user, process.env.JWT_SECRET, { expiresIn: "7d" });
    res.status(201).json({ token, user });
  } catch (e) {
    res.status(e.code === "ER_DUP_ENTRY" ? 409 : 500).json({ message: e.code === "ER_DUP_ENTRY" ? "Email already registered" : "Signup failed" });
  }
});

router.post("/login", async (req, res) => {
  const { email, password } = req.body;
  const [rows] = await pool.query("SELECT * FROM users WHERE email=?", [(email || "").toLowerCase()]);
  const userRow = rows[0];
  if (!userRow || !(await bcrypt.compare(password || "", userRow.password_hash)))
    return res.status(401).json({ message: "Invalid email or password" });
  const user = { id: userRow.id, name: userRow.name, email: userRow.email, role: userRow.role };
  const token = jwt.sign(user, process.env.JWT_SECRET, { expiresIn: "7d" });
  res.json({ token, user });
});

export default router;
