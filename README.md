# Krikbuzz Live — starter implementation

## Requirements
- Node.js 20+
- MySQL 8+
- Groq API key (optional; deterministic fallbacks are included)

## 1. Database
Run `backend/schema.sql` in MySQL Workbench or:
```bash
mysql -u root -p < backend/schema.sql
```

## 2. Backend
```bash
cd backend
npm install
cp .env.example .env
```
Edit `.env` with your MySQL password and a long random `JWT_SECRET`.
Set `ADMIN_EMAIL` to the email that should receive the admin role. The first signup with that email becomes admin; in a real deployment, provision admins out-of-band instead of trusting public signup configuration.
Optional: add `GROQ_API_KEY` for AI.
```bash
npm run dev
```
API: `http://localhost:5000/api/health`
WebSocket: `ws://localhost:5000/ws?matchId=demo&since=0`

## 3. Frontend
In another terminal:
```bash
cd frontend
npm install
npm run dev
```
Open the Vite URL, usually `http://localhost:5173`.

## API contract
- `GET /api/health`
- `POST /api/auth/signup` `{name,email,password}`
- `POST /api/auth/login` `{email,password}`
- `GET /api/matches`
- `GET /api/matches/demo/balls?since=0`
- `WS /ws?matchId=demo&since=0`
- `POST /api/matches/demo/predictions` `{innings,over,bucket}`
- `GET /api/matches/demo/leaderboard`
- `POST /api/matches/demo/chat` `{text}`
- `POST /api/matches/demo/ask` `{question}`
- `POST /api/matches/demo/simulate` (admin bearer token)

## Important engineering notes / limitations to address before production
1. **Replay correctness:** the socket registers before it queries missed balls. The client must deduplicate by `seq`. For strict ordering under heavy concurrency, use a per-match serialized publisher/outbox and have the client buffer live messages until replay completes.
2. **Simulator:** this starter creates a continuous demo innings, but does not yet implement innings changes, batter/bowler identity, or over-end prediction settlement. Implement settlement in a transaction when an over closes: sum runs in that over, map to bucket, award 10 for exact and 3 for an adjacent bucket.
3. **Predictions:** the unique key prevents duplicate predictions. For production, lock the match state row in a transaction while checking the over boundary and inserting; this avoids a race with the first ball of an over.
4. **Leaderboard:** points are stored and queried, but scoring is not automatically settled in this starter.
5. **Chat:** the rate limiter is in-memory and resets on restart. Use Redis sorted sets for multi-instance deployments. AI moderation is best-effort; for production, fail closed or use a dedicated moderation service and add audit records.
6. **AI answers:** the model receives stored match facts only and is instructed not to infer missing values. For strongest guarantees, answer deterministic questions (score, top scorer, overs) with SQL first; only use the LLM to phrase the verified result.
7. **Scaling:** use Redis Pub/Sub or a durable stream such as Redis Streams/Kafka for cross-instance fan-out. Add authentication/authorization to the WebSocket handshake, heartbeat/ping, message size limits, backpressure handling, metrics, and load tests.
8. **Security:** add input validation, email verification, password reset, refresh-token rotation, HTTPS, stricter CORS, WebSocket origin checks, and admin provisioning before deployment.
9. **Score calculation:** this demo tracks team totals and legal balls; it does not track batter-level scorecards or bowler figures. Wides/no-balls add one extra run and do not increment legal balls.
