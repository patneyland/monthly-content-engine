# Monthly Content Engine

## Overview
A full-stack application that processes monthly call transcripts into LinkedIn posts. It extracts ideas from transcripts using AI (via OpenRouter), generates post drafts, manages brand voice guidelines with detailed post style definitions, and integrates with Buffer for publishing. Supports multiple brands/clients with a brand selector in the sidebar.

## Recent Changes
- 2026-04-05: Buffer tags & assignee support — when publishing to Buffer, a dialog now opens letting users select tags (checkboxes) and assign a team member (dropdown) before sending. New backend functions in `buffer.ts`: `getTags` (fetches org tags), `getMembers` (fetches org members via connection pattern). `createBufferPost` now accepts optional `tagIds` (type `[TagId!]`) and `assignedToId` (type `UserId`). New API routes: GET `/api/buffer/tags`, GET `/api/buffer/members`. Publish route POST `/api/buffer/publish/:postId` now accepts `tagIds` and `assignedToId` in the request body.
- 2026-04-04: Per-brand Buffer channel — moved `bufferChannelId` from global `integration_settings` to `brand_voice` table so each brand publishes to its own Buffer channel. Settings page keeps token + organization (global account). Brand Voice page has a new "Buffer Channel" card to pick the LinkedIn profile for that brand. Publish route derives brand server-side from post ownership chain (post→idea→intake→brand) for safety. Posts page checks `activeBrand.bufferChannelId` for the publish button.
- 2026-04-04: Buffer publishing integration — added `server/buffer.ts` with GraphQL client for Buffer API (getOrganizations, getChannels, createBufferPost). New API routes: GET `/api/buffer/organizations`, GET `/api/buffer/channels/:orgId`, POST `/api/buffer/publish/:postId`. Settings page now has org/channel selection after entering Buffer token. Posts page shows "Publish to Buffer" button when configured. Published posts are marked as SENT. DB: added `bufferOrganizationId` and `bufferChannelId` columns to `integration_settings`.
- 2026-03-30: Artwork text overhaul — replaced single artworkHeading + designerNotes with `artworkOptions` (array of 5-10 {heading, subtitle} objects) displayed as tiles below the caption. Added carousel text generator (`carouselSlides` field + `/api/posts/:id/carousel` endpoint) for multi-slide artwork text. Removed designerNotes entirely. Artwork data is no longer sent to Buffer/webhook — only the caption is pushed.
- 2026-03-29: Fixed strict rules enforcement — strict rules are now separated from brand context and appended at the very end of every system prompt in a strongly worded mandatory block (most prominent position for LLMs). Previously they were buried inside the brand context blob where the AI would often ignore them.
- 2026-03-08: Filtered model dropdown to only show models with structured JSON output support (response_format/structured_outputs). Excludes code-specific, vision, audio, search, dated variants, and niche models. Dynamic via OpenRouter API — new compatible models appear automatically.
- 2026-03-08: Multi-model test suite — each prompt type (idea extraction, post generation, regeneration, edit) runs 8 concurrent tests with randomly selected models from a pool of 6 providers. `TEST_MODEL` env var forces a specific model. Added `sanitizeJsonString` in `callOpenRouter` to handle pretty-printed JSON and markdown fences from non-OpenAI models.
- 2026-03-08: Fixed "Bad control character" JSON parse error in production. Enhanced `sanitizeJsonString` to escape raw control characters (newlines, tabs, carriage returns) inside JSON string values when initial parse fails. Uses try/catch with fallback regex that targets only content within JSON string literals.
- 2026-03-08: Added Vitest test suite with real OpenRouter API tests. `tests/openrouter.test.ts` covers LLM connection, idea extraction, post generation, regeneration, and editing with live API calls. `tests/api.test.ts` covers all storage CRUD operations (brands, intakes, ideas, drafts, settings, prompts, LLM logs). Run with `npx vitest run`. Config in `vitest.config.ts`.
- 2026-03-08: Switched OpenRouter API calls from `json_object` to `json_schema` structured outputs with strict schemas for all LLM functions (extractIdeas, generatePost, regeneratePost, editPost, testLLMConnection). Added `sanitizeJsonString` helper to strip markdown code fences and control characters before JSON.parse, fixing "Unexpected token" and "Bad control character" errors.
- 2026-03-05: Made entire prompts editable — dynamic content (idea title, description, instructions, transcript, notes, current draft, edit instructions) now injected via template variables instead of being hardcoded in user messages. New variables: `{{TRANSCRIPT}}`, `{{NOTES}}`, `{{IDEA_TITLE}}`, `{{IDEA_DESCRIPTION}}`, `{{INSTRUCTIONS}}`, `{{CURRENT_DRAFT}}`, `{{EDIT_INSTRUCTIONS}}`. Added "Reset to Defaults" button and POST `/api/prompts/reset` endpoint.
- 2026-03-05: Added "Edit Draft" feature — users can type short edit instructions in a text box on the Posts page and click "Edit Draft" to apply targeted changes via LLM, without fully regenerating. New endpoint POST `/api/posts/:id/edit-draft` and `editPost` function in openrouter.ts.
- 2026-03-05: Removed hashtags entirely — dropped hashtagRules from brand_voice, hashtags from post_drafts, removed from all prompt templates, return types, routes, mock data, and UI.
- 2026-03-05: LLM request logs now store the full prompt (system + user messages) and full response without truncation. Log rows are clickable to open a detail dialog showing the complete prompt and response. Format: `[SYSTEM]\n...\n\n---\n\n[USER]\n...`.
- 2026-03-05: Added LLM request logging — all OpenRouter calls now log prompt message, token counts, model, duration to `llm_request_logs` table. Settings page shows paginated log table with Download CSV and Clear Logs. API: GET/DELETE `/api/llm-logs`, GET `/api/llm-logs/download`.
- 2026-02-26: Added per-prompt model selection — each prompt template (idea extraction, post generation, post regeneration) now has its own model dropdown on Settings page. Models stored in prompt_templates table (ideaExtractionModel, postGenerationModel, postRegenerationModel columns). OpenRouter calls use the corresponding model per prompt.
- 2026-02-25: Added individual draft deletion — DELETE /api/posts/:id endpoint, deletePostDraft in storage, delete button in Posts editor header
- 2026-02-25: Added month-based organization — monthly_intake now has targetMonth (YYYY-MM) field. Ideas and Posts pages have MonthTabs for filtering by month. Ingest page has target month picker. Manual idea creation accepts targetMonth. API responses for ideas/posts enriched with targetMonth. Legacy data falls back to createdAt-derived month.
- 2026-02-20: Simplified Brand Voice page — first 3 tabs (Overview, Writing Style, Strict Rules) now use free-form textboxes instead of structured inputs. New DB columns: overview_text, writing_style_text, strict_rules_text. buildBrandContext uses new fields with fallback to legacy structured fields. Old columns retained for backward compat.
- 2026-02-20: Settings page prompts collapsed into clickable list with edit dialog; added "Show Brand Context" preview button on both Settings and Brand Voice pages (GET /api/brand-context/:id)
- 2026-02-20: Added multi-brand support with brand selector in sidebar, brand_voice now supports multiple records with name field, monthly_intake scoped by brandVoiceId, all data queries filtered by active brand
- 2026-02-20: Added prompt templates table and Settings panel for editable AI prompts
- 2026-02-20: Connected all frontend pages to real API (replaced mock data)
- 2026-02-20: Built full backend with Express API routes, PostgreSQL storage, and OpenRouter integration
- 2026-02-20: Database schema defined and seeded with default brand voice + prompt templates

## User Preferences
- Design aesthetic: "Productivity Minimalist" with Inter and JetBrains Mono fonts
- OpenRouter for LLM calls using user's own API key (OPENROUTER_API_KEY secret)
- Post styles are objects with name + description (not simple strings)
- Prompts stored in database and editable via Settings page
- Multi-brand support: users can create/switch between brands (clients)

## Project Architecture
- **Frontend**: React + Vite + TanStack Query + shadcn/ui + wouter routing
- **Backend**: Express.js with PostgreSQL via Drizzle ORM
- **AI**: OpenRouter API (openai/gpt-4o-mini model)
- **Database tables**: brand_voice (multi-record with name), monthly_intake (has brandVoiceId FK), ideas, post_drafts, integration_settings (Buffer token), prompt_templates, llm_request_logs

### Key Files
- `shared/schema.ts` - Drizzle schema + Zod validation + types
- `server/storage.ts` - Database storage interface and implementation
- `server/routes.ts` - Express API routes
- `server/openrouter.ts` - OpenRouter LLM integration with dynamic prompts
- `client/src/lib/brandContext.tsx` - Active brand React context (persisted in localStorage)
- `client/src/components/Layout.tsx` - Sidebar with brand selector below Settings nav
- `client/src/pages/` - Ingest, Ideas, Posts, BrandVoice, Settings pages
- `client/src/lib/queryClient.ts` - TanStack Query client + apiRequest helper

### Prompt Template Variables
- `{{BRAND_CONTEXT}}` - Full brand voice guidelines
- `{{OVERVIEW}}` - Mission & audience
- `{{WRITING_STYLE}}` - Tone & examples
- `{{STRICT_RULES}}` - Do/don't rules & banned phrases
- `{{POST_STYLE}}` - Selected post type name + description
- `{{TRANSCRIPT}}` - Call transcript (idea extraction)
- `{{NOTES}}` - Transcript notes (idea extraction)
- `{{IDEA_TITLE}}` - Idea title (post generation/regeneration/edit)
- `{{IDEA_DESCRIPTION}}` - Idea description (post generation)
- `{{INSTRUCTIONS}}` - Additional instructions (post generation/regeneration)
- `{{CURRENT_DRAFT}}` - Existing draft text (regeneration/edit)
- `{{EDIT_INSTRUCTIONS}}` - User's edit instructions (edit draft)

### API Endpoints
- GET `/api/brands` - List all brands
- POST `/api/brands` - Create new brand
- GET/PUT/DELETE `/api/brand-voice/:id` - Brand voice by ID
- GET/POST `/api/intakes?brandId=` - Monthly transcript intakes (scoped by brand)
- GET `/api/ideas?brandId=` - Content ideas (scoped by brand)
- PATCH `/api/ideas/:id` - Update idea
- POST `/api/extract-ideas` - LLM-powered idea extraction (requires brandVoiceId)
- GET `/api/posts?brandId=` - Post drafts (scoped by brand)
- PATCH `/api/posts/:id` - Update post
- POST `/api/generate-posts` - LLM-powered post generation (requires brandVoiceId)
- POST `/api/posts/:id/regenerate` - Regenerate a draft (accepts brandVoiceId)
- GET/PUT `/api/settings` - Integration settings (Buffer access token)
- GET `/api/buffer/organizations` - List Buffer organizations
- GET `/api/buffer/channels/:orgId` - List channels for org
- GET `/api/buffer/tags` - List tags for configured org
- GET `/api/buffer/members` - List team members for configured org
- POST `/api/buffer/publish/:postId` - Publish post to Buffer (accepts optional `tagIds`, `assignedToId` in body)
- GET/PUT `/api/prompts` - Prompt templates
- POST `/api/test-llm` - Test OpenRouter connection

### Buffer API Reference
Buffer uses a **GraphQL API** at `https://api.buffer.com`. All requests are POST with `Content-Type: application/json` and `Authorization: Bearer <BUFFER_ACCESS_TOKEN>`.

#### Get Organizations
Fetch all organizations belonging to the authenticated account.
```graphql
query GetOrganizations {
  account {
    organizations {
      id
      name
      ownerEmail
    }
  }
}
```

#### Get Channels
Fetch all channels for a given organization. Requires `organizationId`.
```graphql
query GetChannels {
  channels(input: {
    organizationId: "some_organization_id"
  }) {
    id
    name
    displayName
    service
    avatar
    isQueuePaused
  }
}
```

#### Create Post
Create a text post on a channel. Required fields: `channelId`, `schedulingType` (automatic | notification), `mode` (addToQueue | shareNow | shareNext), `text`.
```graphql
mutation CreatePost {
  createPost(input: {
    text: "Hello there, this is another one!",
    channelId: "some_channel_id",
    schedulingType: automatic,
    mode: addToQueue
  }) {
    ... on PostActionSuccess {
      post {
        id
        text
        assets {
          id
          mimeType
        }
      }
    }
    ... on MutationError {
      message
    }
  }
}
```
Response union: `PostActionSuccess` (contains the created post) or `MutationError` (contains error message).
