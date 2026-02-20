# Monthly Content Engine

## Overview
A full-stack application that processes monthly call transcripts into LinkedIn posts. It extracts ideas from transcripts using AI (via OpenRouter), generates post drafts, manages brand voice guidelines with detailed post style definitions, and integrates with Loomly for publishing.

## Recent Changes
- 2026-02-20: Added prompt templates table and Settings panel for editable AI prompts
- 2026-02-20: Connected all frontend pages to real API (replaced mock data)
- 2026-02-20: Built full backend with Express API routes, PostgreSQL storage, and OpenRouter integration
- 2026-02-20: Database schema defined and seeded with default brand voice + prompt templates

## User Preferences
- Design aesthetic: "Productivity Minimalist" with Inter and JetBrains Mono fonts
- OpenRouter for LLM calls using user's own API key (OPENROUTER_API_KEY secret)
- Post styles are objects with name + description (not simple strings)
- Prompts stored in database and editable via Settings page

## Project Architecture
- **Frontend**: React + Vite + TanStack Query + shadcn/ui + wouter routing
- **Backend**: Express.js with PostgreSQL via Drizzle ORM
- **AI**: OpenRouter API (openai/gpt-4o-mini model)
- **Database tables**: brand_voice, monthly_intake, ideas, post_drafts, integration_settings, prompt_templates

### Key Files
- `shared/schema.ts` - Drizzle schema + Zod validation + types
- `server/storage.ts` - Database storage interface and implementation
- `server/routes.ts` - Express API routes
- `server/openrouter.ts` - OpenRouter LLM integration with dynamic prompts
- `client/src/pages/` - Ingest, Ideas, Posts, BrandVoice, Settings pages
- `client/src/lib/queryClient.ts` - TanStack Query client + apiRequest helper

### Prompt Template Variables
- `{{BRAND_CONTEXT}}` - Injected brand voice guidelines
- `{{POST_STYLE}}` - Injected post style name + description

### API Endpoints
- GET/PUT `/api/brand-voice` - Brand voice configuration
- GET/POST `/api/intakes` - Monthly transcript intakes
- GET/PATCH `/api/ideas` - Content ideas
- POST `/api/extract-ideas` - LLM-powered idea extraction
- GET/PATCH `/api/posts` - Post drafts
- POST `/api/generate-posts` - LLM-powered post generation
- POST `/api/posts/:id/regenerate` - Regenerate a draft
- POST `/api/posts/:id/send-to-loomly` - Send to Loomly via Zapier or direct API
- GET/PUT `/api/settings` - Integration settings
- GET/PUT `/api/prompts` - Prompt templates
- POST `/api/test-llm` - Test OpenRouter connection
- POST `/api/test-webhook` - Test Zapier webhook
