import { useEffect, useState } from "react";
import "./App.css";

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:4000";

function App() {
  const [userId, setUserId] = useState("user1");
  const [ambience, setAmbience] = useState("forest");
  const [text, setText] = useState("");
  const [entries, setEntries] = useState([]);
  const [analysis, setAnalysis] = useState(null);
  const [insights, setInsights] = useState(null);
  const [busy, setBusy] = useState(false);

  const fetchEntries = async (uid) => {
    try {
      const r = await fetch(`${API_BASE}/api/journal/${uid}`);
      const data = await r.json();
      setEntries(data.entries || []);
    } catch (err) {
      console.error(err);
      setEntries([]);
    }
  };

  const fetchInsights = async (uid) => {
    try {
      const r = await fetch(`${API_BASE}/api/journal/insights/${uid}`);
      if (r.ok) {
        const data = await r.json();
        setInsights(data);
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    const load = async () => {
      await fetchEntries(userId);
      await fetchInsights(userId);
    };
    load();
  }, [userId]);

  const createEntry = async () => {
    if (!text.trim()) return;
    setBusy(true);

    await fetch(`${API_BASE}/api/journal`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ userId, ambience, text }),
    });

    setText("");
    await fetchEntries(userId);
    await fetchInsights(userId);
    setBusy(false);
  };

  const analyzeText = async () => {
    if (!text.trim()) return;

    setBusy(true);

    const r = await fetch(`${API_BASE}/api/journal/analyze`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ text }),
    });

    const data = await r.json();
    setAnalysis(data);
    setBusy(false);
  };

  return (
    <div className="app">
      <header className="header">
        <h1>AI-Assisted Journal</h1>
        <p>Write a session journal entry and get emotion analysis.</p>
      </header>

      {/* JOURNAL INPUT */}
      <div className="card journal-card">
        <div className="form-group">
          <label>User ID</label>
          <input value={userId} onChange={(e) => setUserId(e.target.value)} />
        </div>

        <div className="form-group">
          <label>Ambience</label>
          <select
            value={ambience}
            onChange={(e) => setAmbience(e.target.value)}
          >
            <option>forest</option>
            <option>ocean</option>
            <option>mountain</option>
          </select>
        </div>

        <div className="form-group">
          <label>Journal Text</label>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={4}
            placeholder="Write about your thoughts..."
          />
        </div>

        <div className="actions">
          <button onClick={createEntry} disabled={busy}>
            {busy ? "Saving..." : "Save Entry"}
          </button>

          <button onClick={analyzeText} disabled={busy} className="analyze-btn">
            Analyze
          </button>
        </div>

        {analysis && (
          <div className="analysis">
            <h3>AI Emotion Analysis</h3>

            <p>
              <strong>Emotion:</strong> {analysis.emotion}
            </p>

            <p>
              <strong>Keywords:</strong> {(analysis.keywords || []).join(", ")}
            </p>

            <p>
              <strong>Summary:</strong> {analysis.summary}
            </p>
          </div>
        )}
      </div>

      {/* PREVIOUS ENTRIES */}
      <div className="card entries-card">
        <h2>Previous Entries</h2>

        {entries.length === 0 ? (
          <p className="empty">No entries yet.</p>
        ) : (
          entries.map((e) => (
            <div key={e.id} className="entry">
              <div className="entry-meta">
                {new Date(e.created_at).toLocaleString()} • {e.ambience}
              </div>

              <div className="entry-text">{e.text}</div>

              <div className="entry-meta">
                Emotion: {e.emotion || "unknown"} | Keywords:{" "}
                {(e.keywords || []).join(", ")}
              </div>
            </div>
          ))
        )}
      </div>

      {/* INSIGHTS */}
      <div className="card insights-card">
        <h2>Insights</h2>

        {insights ? (
          <ul className="insight-list">
            <li>
              <strong>Total entries:</strong> {insights.totalEntries}
            </li>

            <li>
              <strong>Top emotion:</strong> {insights.topEmotion}
            </li>

            <li>
              <strong>Most used ambience:</strong>{" "}
              {insights.mostUsedAmbience || "none"}
            </li>

            <li>
              <strong>Recent keywords:</strong>{" "}
              {(insights.recentKeywords || []).join(", ")}
            </li>
          </ul>
        ) : (
          <p>Loading insights...</p>
        )}
      </div>
    </div>
  );
}

export default App;
