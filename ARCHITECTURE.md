# Architecture

## System Components

- Backend: Node.js + Express with SQLite
- LLM integration: OpenAI GPT-3.5-turbo via `/api/journal/analyze`
- Frontend: React (Vite)

### Data Model

- Table `journal_entries`:
  - id, user_id, ambience, text, emotion, keywords, summary, created_at

## Scalability to 100k users

1. Move to managed Postgres for writes and analytics.
2. Add connection pooling and read-replicas.
3. Add horizontal backend scaling behind load balancer.
4. Use object storage / caching for large NLP outputs.
5. Split into microservices: journaling, insights, LLM analysis, analytics.

## LLM cost reduction

- Cache analysis results by text hash.
- Only call LLM on user request (or when text changes).
- Use smaller models for quick classification.
- Batch processing for offline insights.

## Caching repeated analysis

- Use a hash of journal text and metadata as cache key.
- Store analysis outputs in DB and return when text is unchanged.
- Add Redis/memory cache for short-lived reuse.

## Protecting sensitive data

- Encrypt data at rest in DB (column-level encryption for text).
- Use TLS for all API endpoints.
- Add RBAC/auth tokens in API layer.
- Add data retention and deletion by user request.
- Use strict CORS and origin validation.
