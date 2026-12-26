import React, { useEffect, useMemo, useRef, useState } from "react";

const API = "http://localhost:5000";
const token = () => localStorage.getItem("krikbuzzToken");
async function request(path, options = {}) {
  const response = await fetch(API + path, {
    ...options,
    headers: { "Content-Type": "application/json", ...(token() ? { Authorization: `Bearer ${token()}` } : {}), ...(options.headers || {}) }
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || "Request failed");
  return data;
}

function Auth({ onLogin }) {
  const [mode,setMode] = useState("login"), [name,setName] = useState(""), [email,setEmail] = useState(""), [password,setPassword] = useState(""), [error,setError] = useState("");
  async function submit(e) {
    e.preventDefault(); setError("");
    try {
      const data = await request(`/api/auth/${mode}`, { method:"POST", body:JSON.stringify({ name,email,password }) });
      localStorage.setItem("krikbuzzToken",data.token); onLogin(data.user);
    } catch(err) { setError(err.message); }
  }
  return <form className="auth panel" onSubmit={submit}>
    <h2>{mode === "login" ? "Welcome back" : "Create your fan account"}</h2>
    {mode === "signup" && <input aria-label="Name" placeholder="Your name" value={name} onChange={e=>setName(e.target.value)} required/>}
    <input aria-label="Email" type="email" placeholder="Email" value={email} onChange={e=>setEmail(e.target.value)} required/>
    <input aria-label="Password" type="password" placeholder="Password (8+ characters)" value={password} onChange={e=>setPassword(e.target.value)} required minLength="8"/>
    <button>{mode === "login" ? "Login" : "Sign up"}</button>
    {error && <p className="error" role="alert">{error}</p>}
    <p className="muted">{mode === "login" ? "New fan?" : "Already registered?"} <a href="#" onClick={e=>{e.preventDefault();setMode(mode==="login"?"signup":"login");}}> {mode==="login"?"Create account":"Login"}</a></p>
  </form>;
}

function App() {
  const [user,setUser] = useState(null), [balls,setBalls] = useState([]), [chat,setChat] = useState([]), [question,setQuestion] = useState("Who has scored the most runs?"), [answer,setAnswer] = useState(""), [message,setMessage] = useState(""), [bucket,setBucket] = useState("6-10"), [leaderboard,setLeaderboard] = useState([]), [error,setError] = useState("");
  const lastSeq = useRef(0);
  const latest = balls.at(-1);
  const score = latest ? `${latest.total_runs}/${latest.total_wickets}` : "0/0";
  const overs = latest ? `${Math.floor(latest.legal_balls/6)}.${latest.legal_balls%6}` : "0.0";
  const runRate = latest?.legal_balls ? (latest.total_runs/(latest.legal_balls/6)).toFixed(2) : "0.00";

  useEffect(() => {
    if (!token()) return;
    request("/api/matches/demo/balls?since=0").then(d => {
      setBalls(d.balls); lastSeq.current = d.balls.at(-1)?.seq || 0;
    }).catch(e=>setError(e.message));
    request("/api/matches/demo/leaderboard").then(d=>setLeaderboard(d.leaderboard)).catch(()=>{});
    const ws = new WebSocket(`ws://localhost:5000/ws?matchId=demo&since=${lastSeq.current}`);
    ws.onmessage = event => {
      const data = JSON.parse(event.data);
      if (data.type === "ball") {
        setBalls(old => {
          if (old.some(b=>b.seq===data.seq)) return old;
          lastSeq.current = Math.max(lastSeq.current,data.seq);
          return [...old,data].sort((a,b)=>a.seq-b.seq).slice(-120);
        });
      } else if (data.type === "commentary") {
        setBalls(old=>old.map(b=>b.seq===data.seq?{...b,commentary:data.commentary}:b));
      } else if (data.type === "chat") setChat(old=>[...old,data.message].slice(-60));
    };
    ws.onerror = () => setError("Live connection interrupted. Refresh to reconnect and replay missed balls.");
    return () => ws.close();
  }, [user]);

  async function sendChat(e) {
    e.preventDefault();
    try { const d=await request("/api/matches/demo/chat",{method:"POST",body:JSON.stringify({text:message})}); setChat(old=>[...old,d.message]); setMessage(""); }
    catch(e){setError(e.message);}
  }
  async function predict(e) {
    e.preventDefault();
    try { await request("/api/matches/demo/predictions",{method:"POST",body:JSON.stringify({innings:1,over:latest?Math.floor(latest.legal_balls/6):0,bucket})}); setError("Prediction saved."); }
    catch(e){setError(e.message);}
  }
  async function ask(e) {
    e.preventDefault(); setAnswer("Thinking...");
    try { const d=await request("/api/matches/demo/ask",{method:"POST",body:JSON.stringify({question})}); setAnswer(d.answer); }
    catch(e){setAnswer(e.message);}
  }

  if (!user) return <main className="auth-wrap"><header><h1>🏏 Krikbuzz <span>LIVE</span></h1><p>Every ball. Every fan. One live centre.</p></header><Auth onLogin={setUser}/></main>;

  return <main className="shell">
    <header className="top"><div><h1>🏏 Krikbuzz <span>LIVE</span></h1><small>India vs Australia · Demo match</small></div><div className="user">{user.name} <button className="secondary" onClick={()=>{localStorage.removeItem("krikbuzzToken");setUser(null);}}>Logout</button></div></header>
    {error && <p className="notice" role="status">{error}<button className="secondary" onClick={()=>setError("")}>×</button></p>}
    <section className="score panel">
      <div><span className="live-dot"></span> LIVE DEMO</div><h2>IND <strong>{score}</strong></h2><p>Overs {overs} · Run rate {runRate}</p>
      <div className="recent"><b>Ball-by-ball</b><div>{balls.slice(-12).map(b=><span key={b.seq} title={b.commentary}>{b.extra_type || (b.wickets?"W":b.runs)}</span>)}</div></div>
    </section>
    <div className="columns">
      <section className="panel"><h3>Live commentary</h3><div className="feed" aria-live="polite">{balls.slice().reverse().map(b=><article key={b.seq}><b>{b.over_number}.{b.ball_number}</b><span>{b.commentary || `${b.runs} runs`}</span><small>{b.total_runs}/{b.total_wickets}</small></article>)}{!balls.length&&<p className="muted">Waiting for the first ball…</p>}</div></section>
      <div className="side">
        <section className="panel"><h3>Predict next over</h3><form onSubmit={predict}><select value={bucket} onChange={e=>setBucket(e.target.value)}><option>0-5</option><option>6-10</option><option>11+</option></select><button>Submit prediction</button></form><small className="muted">One prediction per fan per over. Locks when the over begins.</small></section>
        <section className="panel"><h3>Leaderboard</h3>{leaderboard.length?leaderboard.map((p,i)=><p key={p.id}>{i+1}. {p.name} <b>{p.points||0} pts</b></p>):<p className="muted">No scored predictions yet.</p>}</section>
        <section className="panel"><h3>Ask the match</h3><form onSubmit={ask}><input value={question} onChange={e=>setQuestion(e.target.value)} aria-label="Ask a match question"/><button>Ask AI</button></form>{answer&&<p>{answer}</p>}</section>
      </div>
    </div>
    <section className="panel chat"><h3>Fan chat</h3><div className="chatlog" aria-live="polite">{chat.map(c=><p key={c.id}><b>{c.name}:</b> {c.text}</p>)}{!chat.length&&<p className="muted">Be the first to start the conversation.</p>}</div><form onSubmit={sendChat}><input value={message} onChange={e=>setMessage(e.target.value)} maxLength="500" placeholder="Share your match thoughts…" aria-label="Chat message" required/><button>Send</button></form></section>
    <footer>Demo simulator updates approximately every 2.5 seconds.</footer>
  </main>;
}
export default App;
