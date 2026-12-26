const key = process.env.GROQ_API_KEY;

async function askAI(system, prompt) {
  if (!key) return null;
  try {
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { "Authorization": `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
        temperature: 0.2,
        messages: [{ role: "system", content: system }, { role: "user", content: prompt }]
      })
    });
    if (!response.ok) return null;
    const data = await response.json();
    return data.choices?.[0]?.message?.content?.trim() || null;
  } catch {
    return null;
  }
}

// Commentary prompt contains only this delivery's structured data.
export async function ballCommentary(ball) {
  const result = await askAI(
    "Write one short cricket commentary line using only the supplied delivery facts. Do not infer player names or invent events. If facts are limited, describe only the runs and wicket.",
    JSON.stringify(ball)
  );
  return result || `${ball.runs} run${ball.runs === 1 ? "" : "s"}${ball.wickets ? " and a wicket" : ""}.`;
}

export async function moderateChat(text) {
  const result = await askAI(
    "Classify the message for targeted harassment, hate, threats, or explicit abuse. Reply with only SAFE or BLOCK.",
    text
  );
  // Fail closed only when the model explicitly says BLOCK; add deterministic checks as a fallback.
  if (result && /^BLOCK\b/i.test(result)) return false;
  const blocked = /\b(kill yourself|racial slur|threaten to hurt)\b/i.test(text);
  return !blocked;
}

export async function answerMatchQuestion(question, facts) {
  const result = await askAI(
    "Answer only from the JSON match facts supplied. Never invent statistics, names, or events. If the answer is not present, say: I don't have enough match data to answer that yet.",
    `MATCH DATA: ${JSON.stringify(facts)}\nQUESTION: ${question}`
  );
  return result || "I don't have enough match data to answer that yet.";
}
