import { sql } from "drizzle-orm";
import { pgTable, text, varchar, boolean, integer, jsonb, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const brandVoice = pgTable("brand_voice", {
  id: integer("id").primaryKey().default(1),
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
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const monthlyIntake = pgTable("monthly_intake", {
  id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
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

// Insert schemas
export const insertBrandVoiceSchema = createInsertSchema(brandVoice).omit({ id: true, updatedAt: true });
export const insertMonthlyIntakeSchema = createInsertSchema(monthlyIntake).omit({ id: true, createdAt: true });
export const insertIdeaSchema = createInsertSchema(ideas).omit({ id: true, createdAt: true });
export const insertPostDraftSchema = createInsertSchema(postDrafts).omit({ id: true, updatedAt: true });
export const insertIntegrationSettingsSchema = createInsertSchema(integrationSettings).omit({ id: true, updatedAt: true });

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
