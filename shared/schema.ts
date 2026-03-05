import { sql } from "drizzle-orm";
import { pgTable, text, boolean, integer, jsonb, timestamp, real } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const brandVoice = pgTable("brand_voice", {
  id: integer("id").primaryKey().generatedByDefaultAsIdentity(),
  name: text("name").notNull().default("Default Brand"),
  logoUrl: text("logo_url").notNull().default(""),
  primaryColor: text("primary_color").notNull().default("#000000"),
  mission: text("mission").notNull().default(""),
  audience: text("audience").notNull().default(""),
  tone: jsonb("tone").notNull().default(sql`'[]'::jsonb`).$type<string[]>(),
  postStyles: jsonb("post_styles").notNull().default(sql`'[]'::jsonb`).$type<{ name: string; description: string }[]>(),
  doRules: jsonb("do_rules").notNull().default(sql`'[]'::jsonb`).$type<string[]>(),
  dontRules: jsonb("dont_rules").notNull().default(sql`'[]'::jsonb`).$type<string[]>(),
  bannedPhrases: jsonb("banned_phrases").notNull().default(sql`'[]'::jsonb`).$type<string[]>(),
  ctaStyle: text("cta_style").notNull().default(""),
  hashtagRules: text("hashtag_rules").notNull().default(""),
  examples: jsonb("examples").notNull().default(sql`'[]'::jsonb`).$type<string[]>(),
  overviewText: text("overview_text").notNull().default(""),
  writingStyleText: text("writing_style_text").notNull().default(""),
  strictRulesText: text("strict_rules_text").notNull().default(""),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const monthlyIntake = pgTable("monthly_intake", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  brandVoiceId: integer("brand_voice_id").notNull(),
  targetMonth: text("target_month").notNull().default(""),
  transcriptText: text("transcript_text").notNull(),
  notes: text("notes").notNull().default(""),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const ideas = pgTable("ideas", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  monthlyIntakeId: integer("monthly_intake_id").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  included: boolean("included").notNull().default(true),
  postStyle: text("post_style"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const postDrafts = pgTable("post_drafts", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  ideaId: integer("idea_id").notNull(),
  status: text("status").notNull().default("DRAFT"),
  style: text("style").notNull().default(""),
  title: text("title").notNull(),
  caption: text("caption").notNull().default(""),
  instructions: text("instructions").notNull().default(""),
  hashtags: jsonb("hashtags").notNull().default(sql`'[]'::jsonb`).$type<string[]>(),
  artworkHeading: text("artwork_heading").notNull().default(""),
  designerNotes: jsonb("designer_notes").notNull().default(sql`'[]'::jsonb`).$type<string[]>(),
  loomlyPostId: text("loomly_post_id"),
  loomlyUrl: text("loomly_url"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const integrationSettings = pgTable("integration_settings", {
  id: integer("id").primaryKey().default(1),
  mode: text("mode").notNull().default("ZAPIER"),
  zapierWebhookUrl: text("zapier_webhook_url").default(""),
  loomlyBaseUrl: text("loomly_base_url").default(""),
  loomlyToken: text("loomly_token").default(""),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const promptTemplates = pgTable("prompt_templates", {
  id: integer("id").primaryKey().default(1),
  ideaExtractionPrompt: text("idea_extraction_prompt").notNull().default(""),
  postGenerationPrompt: text("post_generation_prompt").notNull().default(""),
  postRegenerationPrompt: text("post_regeneration_prompt").notNull().default(""),
  editDraftPrompt: text("edit_draft_prompt").notNull().default(""),
  ideaExtractionModel: text("idea_extraction_model").notNull().default("openai/gpt-4o-mini"),
  postGenerationModel: text("post_generation_model").notNull().default("openai/gpt-4o-mini"),
  postRegenerationModel: text("post_regeneration_model").notNull().default("openai/gpt-4o-mini"),
  editDraftModel: text("edit_draft_model").notNull().default("openai/gpt-4o-mini"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const llmRequestLogs = pgTable("llm_request_logs", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
  requestType: text("request_type").notNull(),
  model: text("model").notNull(),
  promptMessage: text("prompt_message").notNull(),
  responseMessage: text("response_message").notNull().default(""),
  promptTokens: integer("prompt_tokens").notNull().default(0),
  completionTokens: integer("completion_tokens").notNull().default(0),
  totalTokens: integer("total_tokens").notNull().default(0),
  cost: real("cost").notNull().default(0),
  durationMs: integer("duration_ms").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// Insert schemas
export const insertBrandVoiceSchema = z.object({
  name: z.string().min(1).optional(),
  logoUrl: z.string().optional(),
  primaryColor: z.string().optional(),
  mission: z.string().optional(),
  audience: z.string().optional(),
  tone: z.array(z.string()).optional(),
  postStyles: z.array(z.object({ name: z.string(), description: z.string() })).optional(),
  doRules: z.array(z.string()).optional(),
  dontRules: z.array(z.string()).optional(),
  bannedPhrases: z.array(z.string()).optional(),
  ctaStyle: z.string().optional(),
  hashtagRules: z.string().optional(),
  examples: z.array(z.string()).optional(),
  overviewText: z.string().optional(),
  writingStyleText: z.string().optional(),
  strictRulesText: z.string().optional(),
});

export const insertMonthlyIntakeSchema = z.object({
  brandVoiceId: z.number(),
  targetMonth: z.string().optional().default(""),
  transcriptText: z.string().min(1),
  notes: z.string().optional().default(""),
});

export const insertIdeaSchema = z.object({
  monthlyIntakeId: z.number(),
  title: z.string().min(1),
  description: z.string(),
  included: z.boolean().optional().default(true),
  postStyle: z.string().nullable().optional(),
});

export const insertPostDraftSchema = z.object({
  ideaId: z.number(),
  status: z.string().optional().default("DRAFT"),
  style: z.string().optional().default(""),
  title: z.string(),
  caption: z.string().optional().default(""),
  instructions: z.string().optional().default(""),
  hashtags: z.array(z.string()).optional().default([]),
  artworkHeading: z.string().optional().default(""),
  designerNotes: z.array(z.string()).optional().default([]),
});

export const insertIntegrationSettingsSchema = z.object({
  mode: z.string().optional().default("ZAPIER"),
  zapierWebhookUrl: z.string().optional().default(""),
  loomlyBaseUrl: z.string().optional().default(""),
  loomlyToken: z.string().optional().default(""),
});

export const insertPromptTemplatesSchema = z.object({
  ideaExtractionPrompt: z.string().optional().default(""),
  postGenerationPrompt: z.string().optional().default(""),
  postRegenerationPrompt: z.string().optional().default(""),
  editDraftPrompt: z.string().optional().default(""),
  ideaExtractionModel: z.string().optional().default("openai/gpt-4o-mini"),
  postGenerationModel: z.string().optional().default("openai/gpt-4o-mini"),
  postRegenerationModel: z.string().optional().default("openai/gpt-4o-mini"),
  editDraftModel: z.string().optional().default("openai/gpt-4o-mini"),
});

export const insertLlmRequestLogSchema = z.object({
  requestType: z.string(),
  model: z.string(),
  promptMessage: z.string(),
  responseMessage: z.string().optional().default(""),
  promptTokens: z.number().optional().default(0),
  completionTokens: z.number().optional().default(0),
  totalTokens: z.number().optional().default(0),
  cost: z.number().optional().default(0),
  durationMs: z.number().optional().default(0),
});

// Types
export type BrandVoice = typeof brandVoice.$inferSelect;
export type InsertBrandVoice = z.infer<typeof insertBrandVoiceSchema>;
export type MonthlyIntake = typeof monthlyIntake.$inferSelect;
export type InsertMonthlyIntake = z.infer<typeof insertMonthlyIntakeSchema>;
export type Idea = typeof ideas.$inferSelect;
export type InsertIdea = z.infer<typeof insertIdeaSchema>;
export type PostDraft = typeof postDrafts.$inferSelect;
export type InsertPostDraft = z.infer<typeof insertPostDraftSchema>;
export type IntegrationSettings = typeof integrationSettings.$inferSelect;
export type InsertIntegrationSettings = z.infer<typeof insertIntegrationSettingsSchema>;
export type PromptTemplates = typeof promptTemplates.$inferSelect;
export type InsertPromptTemplates = z.infer<typeof insertPromptTemplatesSchema>;
export type LlmRequestLog = typeof llmRequestLogs.$inferSelect;
export type InsertLlmRequestLog = z.infer<typeof insertLlmRequestLogSchema>;
