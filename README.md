# AI-Assisted Journal System

## Overview

This is a fullstack app for ArvyaX journaling with:

- Journal creation and retrieval
- LLM emotion analysis API
- Insights API
- React frontend to write entries, analyze text, and view insights

## Run locally

1. Set up backend keys:
   - Create `backend/.env` with `OPENAI_API_KEY=<your_key>` (optional; fallback analysis works).
2. Start backend:
   ```bash
   cd backend
   node index.js
   ```
3. Start frontend:
   ```bash
   cd frontend
   npm run dev
   ```
4. Open `http://localhost:5173`

## API Endpoints

- `POST /api/journal` — create entry
- `GET /api/journal/:userId` — get entries
- `POST /api/journal/analyze` — analyze emotion/keywords/summary
- `GET /api/journal/insights/:userId` — insights

## Notes

- SQLite DB file: `backend/journal.db`
- LLM integration uses OpenAI if key present; fallback heuristics if missing.
