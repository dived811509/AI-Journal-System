require("dotenv").config();
const express = require("express");
const cors = require("cors");
const Database = require("better-sqlite3");
const { Configuration, OpenAIApi } = require("openai");

const app = express();
app.use(cors());
app.use(express.json());

const db = new Database("journal.db");
db.pragma("journal_mode = WAL");
db.prepare(
  `CREATE TABLE IF NOT EXISTS journal_entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  ambience TEXT NOT NULL,
  text TEXT NOT NULL,
  emotion TEXT,
  keywords TEXT,
  summary TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);`,
).run();

const openaiApiKey = process.env.OPENAI_API_KEY || "";
let openai;
if (openaiApiKey) {
  const configuration = new Configuration({ apiKey: openaiApiKey });
  openai = new OpenAIApi(configuration);
}

function parseLLMResponse(responseText) {
  try {
    const parsed = JSON.parse(responseText);
    return {
      emotion: parsed.emotion || "neutral",
      keywords: Array.isArray(parsed.keywords) ? parsed.keywords : [],
      summary: parsed.summary || "",
    };
  } catch {
    const lines = responseText.trim().split("\n").slice(0, 20);
    const text = lines.join(" ");
    return {
      emotion: "neutral",
      keywords: [],
      summary: text,
    };
  }
}

function fallbackAnalysis(text) {
  const lower = text.toLowerCase();
  const mapping = [
    { emotion: "calm", tags: ["calm", "relax", "peace", "serene", "calming"] },
    { emotion: "happy", tags: ["happy", "joy", "good", "great", "smile"] },
    { emotion: "anxious", tags: ["anxious", "nervou", "stress", "worry"] },
    { emotion: "sad", tags: ["sad", "down", "depress", "blue"] },
  ];
  let emotion = "neutral";
  for (const entry of mapping) {
    if (entry.tags.some((tag) => lower.includes(tag))) {
      emotion = entry.emotion;
      break;
    }
  }
  const words = (text.match(/[a-zA-Z]{4,}/g) || []).map((w) => w.toLowerCase());
  const stop = new Set([
    "feel",
    "felt",
    "today",
    "i",
    "the",
    "and",
    "with",
    "for",
    "was",
    "is",
    "in",
    "of",
  ]);
  const freq = {};
  words.forEach((w) => {
    if (!stop.has(w)) freq[w] = (freq[w] || 0) + 1;
  });
  const keywords = Object.entries(freq)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([w]) => w);
  const summary = `User wrote a short journal noting ${keywords.slice(0, 3).join(", ")} and emotions around ${emotion}.`;
  return { emotion, keywords, summary };
}

app.post("/api/journal", (req, res) => {
  const { userId, ambience, text } = req.body;
  if (!userId || !ambience || !text) {
    return res
      .status(400)
      .json({ error: "userId, ambience, and text are required" });
  }
  const stmt = db.prepare(
    `INSERT INTO journal_entries (user_id, ambience, text) VALUES (?, ?, ?)`,
  );
  const info = stmt.run(userId, ambience, text);
  const entry = db
    .prepare("SELECT * FROM journal_entries WHERE id = ?")
    .get(info.lastInsertRowid);
  res.status(201).json({ entry });
});

app.get("/api/journal/:userId", (req, res) => {
  const { userId } = req.params;
  const entries = db
    .prepare(
      "SELECT * FROM journal_entries WHERE user_id = ? ORDER BY created_at DESC",
    )
    .all(userId);
  const parsed = entries.map((e) => ({
    ...e,
    keywords: e.keywords ? JSON.parse(e.keywords) : [],
  }));
  res.json({ entries: parsed });
});

app.post("/api/journal/analyze", async (req, res) => {
  const { text } = req.body;
  if (!text) {
    return res.status(400).json({ error: "text is required" });
  }

  if (!openai) {
    return res.status(200).json(fallbackAnalysis(text));
  }

  try {
    const prompt = `Analyze this journal text and return valid JSON with keys emotion, keywords, and summary.\nText: "${text.replace(/\"/g, '\\"')}"`;
    const completion = await openai.createChatCompletion({
      model: "gpt-3.5-turbo",
      messages: [
        {
          role: "system",
          content: "You are an assistant that outputs strict JSON.",
        },
        { role: "user", content: prompt },
      ],
      temperature: 0.2,
      max_tokens: 220,
    });
    const output = completion.data.choices?.[0]?.message?.content || "";
    const parsed = parseLLMResponse(output);
    return res.json(parsed);
  } catch (err) {
    console.error("LLM error", err?.message || err);
    return res.status(200).json(fallbackAnalysis(text));
  }
});

app.get("/api/journal/insights/:userId", (req, res) => {
  const { userId } = req.params;
  const entries = db
    .prepare(
      "SELECT * FROM journal_entries WHERE user_id = ? ORDER BY created_at DESC",
    )
    .all(userId);
  const totalEntries = entries.length;
  const ambienceCount = {};
  const emotionCount = {};
  const recentKeywords = [];
  for (const e of entries) {
    ambienceCount[e.ambience] = (ambienceCount[e.ambience] || 0) + 1;
    if (e.emotion) emotionCount[e.emotion] = (emotionCount[e.emotion] || 0) + 1;
    if (e.keywords) {
      try {
        const ks = JSON.parse(e.keywords);
        if (Array.isArray(ks)) recentKeywords.push(...ks);
      } catch {}
    }
  }
  const topEmotion =
    Object.entries(emotionCount).sort((a, b) => b[1] - a[1])[0]?.[0] ||
    "neutral";
  const mostUsedAmbience =
    Object.entries(ambienceCount).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  const recentUnique = [...new Set(recentKeywords)].slice(0, 8);
  res.json({
    totalEntries,
    topEmotion,
    mostUsedAmbience,
    recentKeywords: recentUnique,
  });
});

app.listen(process.env.PORT || 4000, () => {
  console.log("Journal API running on port", process.env.PORT || 4000);
});
