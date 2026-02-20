import { eq, inArray } from "drizzle-orm";
import { db } from "./db";
import {
  brandVoice,
  monthlyIntake,
  ideas,
  postDrafts,
  integrationSettings,
  promptTemplates,
  type BrandVoice,
  type InsertBrandVoice,
  type MonthlyIntake,
  type InsertMonthlyIntake,
  type Idea,
  type InsertIdea,
  type PostDraft,
  type InsertPostDraft,
  type IntegrationSettings,
  type InsertIntegrationSettings,
  type PromptTemplates,
  type InsertPromptTemplates,
} from "@shared/schema";

export interface IStorage {
  getAllBrands(): Promise<BrandVoice[]>;
  getBrandVoice(id: number): Promise<BrandVoice | undefined>;
  createBrandVoice(data: InsertBrandVoice): Promise<BrandVoice>;
  updateBrandVoice(id: number, data: InsertBrandVoice): Promise<BrandVoice>;
  deleteBrandVoice(id: number): Promise<void>;

  createIntake(data: InsertMonthlyIntake): Promise<MonthlyIntake>;
  getIntakes(brandVoiceId: number): Promise<MonthlyIntake[]>;
  getIntake(id: number): Promise<MonthlyIntake | undefined>;

  createIdea(data: InsertIdea): Promise<Idea>;
  createIdeas(data: InsertIdea[]): Promise<Idea[]>;
  getIdeasByIntake(intakeId: number): Promise<Idea[]>;
  getIdeasByBrand(brandVoiceId: number): Promise<Idea[]>;
  updateIdea(id: number, data: Partial<InsertIdea>): Promise<Idea>;

  createPostDraft(data: InsertPostDraft): Promise<PostDraft>;
  getPostDraftsByBrand(brandVoiceId: number): Promise<PostDraft[]>;
  getPostDraft(id: number): Promise<PostDraft | undefined>;
  updatePostDraft(id: number, data: Partial<InsertPostDraft & { status: string; loomlyPostId: string | null; loomlyUrl: string | null }>): Promise<PostDraft>;

  getIntegrationSettings(): Promise<IntegrationSettings>;
  upsertIntegrationSettings(data: InsertIntegrationSettings): Promise<IntegrationSettings>;

  getPromptTemplates(): Promise<PromptTemplates>;
  upsertPromptTemplates(data: InsertPromptTemplates): Promise<PromptTemplates>;

  seed(): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  async getAllBrands(): Promise<BrandVoice[]> {
    return db.select().from(brandVoice).orderBy(brandVoice.id);
  }

  async getBrandVoice(id: number): Promise<BrandVoice | undefined> {
    const [row] = await db.select().from(brandVoice).where(eq(brandVoice.id, id));
    return row;
  }

  async createBrandVoice(data: InsertBrandVoice): Promise<BrandVoice> {
    const [row] = await db.insert(brandVoice).values({
      name: data.name || "New Brand",
      mission: data.mission || "",
      audience: data.audience || "",
      tone: data.tone || [],
      postStyles: data.postStyles || [],
      doRules: data.doRules || [],
      dontRules: data.dontRules || [],
      bannedPhrases: data.bannedPhrases || [],
      ctaStyle: data.ctaStyle || "",
      hashtagRules: data.hashtagRules || "",
      examples: data.examples || [],
      overviewText: data.overviewText || "",
      writingStyleText: data.writingStyleText || "",
      strictRulesText: data.strictRulesText || "",
    }).returning();
    return row;
  }

  async updateBrandVoice(id: number, data: InsertBrandVoice): Promise<BrandVoice> {
    const [updated] = await db
      .update(brandVoice)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(brandVoice.id, id))
      .returning();
    return updated;
  }

  async deleteBrandVoice(id: number): Promise<void> {
    await db.transaction(async (tx) => {
      const intakes = await tx.select().from(monthlyIntake).where(eq(monthlyIntake.brandVoiceId, id));
      const intakeIds = intakes.map(i => i.id);
      if (intakeIds.length > 0) {
        const ideasList = await tx.select().from(ideas).where(inArray(ideas.monthlyIntakeId, intakeIds));
        const ideaIds = ideasList.map(i => i.id);
        if (ideaIds.length > 0) {
          await tx.delete(postDrafts).where(inArray(postDrafts.ideaId, ideaIds));
          await tx.delete(ideas).where(inArray(ideas.id, ideaIds));
        }
        await tx.delete(monthlyIntake).where(inArray(monthlyIntake.id, intakeIds));
      }
      await tx.delete(brandVoice).where(eq(brandVoice.id, id));
    });
  }

  async createIntake(data: InsertMonthlyIntake): Promise<MonthlyIntake> {
    const [row] = await db.insert(monthlyIntake).values(data).returning();
    return row;
  }

  async getIntakes(brandVoiceId: number): Promise<MonthlyIntake[]> {
    return db.select().from(monthlyIntake)
      .where(eq(monthlyIntake.brandVoiceId, brandVoiceId))
      .orderBy(monthlyIntake.createdAt);
  }

  async getIntake(id: number): Promise<MonthlyIntake | undefined> {
    const [row] = await db.select().from(monthlyIntake).where(eq(monthlyIntake.id, id));
    return row;
  }

  async createIdea(data: InsertIdea): Promise<Idea> {
    const [row] = await db.insert(ideas).values(data).returning();
    return row;
  }

  async createIdeas(data: InsertIdea[]): Promise<Idea[]> {
    if (data.length === 0) return [];
    return db.insert(ideas).values(data).returning();
  }

  async getIdeasByIntake(intakeId: number): Promise<Idea[]> {
    return db.select().from(ideas).where(eq(ideas.monthlyIntakeId, intakeId));
  }

  async getIdeasByBrand(brandVoiceId: number): Promise<Idea[]> {
    const intakes = await this.getIntakes(brandVoiceId);
    const intakeIds = intakes.map(i => i.id);
    if (intakeIds.length === 0) return [];
    return db.select().from(ideas)
      .where(inArray(ideas.monthlyIntakeId, intakeIds))
      .orderBy(ideas.id);
  }

  async updateIdea(id: number, data: Partial<InsertIdea>): Promise<Idea> {
    const [row] = await db.update(ideas).set(data).where(eq(ideas.id, id)).returning();
    return row;
  }

  async createPostDraft(data: InsertPostDraft): Promise<PostDraft> {
    const [row] = await db.insert(postDrafts).values(data).returning();
    return row;
  }

  async getPostDraftsByBrand(brandVoiceId: number): Promise<PostDraft[]> {
    const ideasList = await this.getIdeasByBrand(brandVoiceId);
    const ideaIds = ideasList.map(i => i.id);
    if (ideaIds.length === 0) return [];
    return db.select().from(postDrafts)
      .where(inArray(postDrafts.ideaId, ideaIds))
      .orderBy(postDrafts.updatedAt);
  }

  async getPostDraft(id: number): Promise<PostDraft | undefined> {
    const [row] = await db.select().from(postDrafts).where(eq(postDrafts.id, id));
    return row;
  }

  async updatePostDraft(id: number, data: Partial<InsertPostDraft & { status: string; loomlyPostId: string | null; loomlyUrl: string | null }>): Promise<PostDraft> {
    const [row] = await db
      .update(postDrafts)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(postDrafts.id, id))
      .returning();
    return row;
  }

  async getIntegrationSettings(): Promise<IntegrationSettings> {
    const [row] = await db.select().from(integrationSettings).limit(1);
    if (!row) {
      const [created] = await db.insert(integrationSettings).values({ id: 1 }).returning();
      return created;
    }
    return row;
  }

  async upsertIntegrationSettings(data: InsertIntegrationSettings): Promise<IntegrationSettings> {
    const existing = await this.getIntegrationSettings();
    const [updated] = await db
      .update(integrationSettings)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(integrationSettings.id, existing.id))
      .returning();
    return updated;
  }

  async getPromptTemplates(): Promise<PromptTemplates> {
    const [row] = await db.select().from(promptTemplates).limit(1);
    if (!row) {
      const [created] = await db.insert(promptTemplates).values({ id: 1 }).returning();
      return created;
    }
    return row;
  }

  async upsertPromptTemplates(data: InsertPromptTemplates): Promise<PromptTemplates> {
    const existing = await this.getPromptTemplates();
    const [updated] = await db
      .update(promptTemplates)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(promptTemplates.id, existing.id))
      .returning();
    return updated;
  }

  async seed(): Promise<void> {
    const brands = await this.getAllBrands();
    if (brands.length === 0) {
      await this.createBrandVoice({
        name: "Default Brand",
        mission: "To empower solo founders to build sustainable businesses without burnout.",
        audience: "Early-stage SaaS founders, indie hackers, and creative entrepreneurs.",
        tone: ["Professional", "Direct", "Empathetic"],
        postStyles: [
          { name: "Sales Post", description: "Direct and persuasive, focused on highlighting the value proposition and driving conversions. Use a clear CTA." },
          { name: "Educational Post", description: "Informative and structured, breaking down complex topics into easy-to-understand actionable steps. Usually starts with a hook." },
          { name: "Storytelling", description: "Narrative-driven, focusing on personal experiences, challenges overcome, and the lessons learned. Vulnerable but professional." },
          { name: "Contrarian Take", description: "Challenges common industry advice with a well-reasoned alternative perspective to spark engagement and debate." },
        ],
        doRules: ["Use short paragraphs", "Focus on actionable advice", "Share personal failures"],
        dontRules: ["No corporate jargon", "Don't use 'delve' or 'landscape'", "No clickbait"],
        bannedPhrases: ["Game-changer", "Revolutionary", "Synergy", "Thought leader"],
        ctaStyle: "Ask a specific question related to the reader's experience.",
        hashtagRules: "Max 3-5 hashtags, specific to the niche.",
        examples: [
          "I used to think working 80 hours a week was a badge of honor.\n\nI was wrong.\n\nHere's what happened when I cut my hours in half...",
          "The best marketing strategy isn't ads. It's building a product people actually want.\n\nStop shouting. Start listening.",
        ],
      });
    }

    const pt = await this.getPromptTemplates();
    if (pt.ideaExtractionPrompt === "") {
      await this.upsertPromptTemplates({
        ideaExtractionPrompt: `You are a LinkedIn content strategist. Extract post ideas from a monthly call transcript.

{{BRAND_CONTEXT}}

Return a JSON object with an "ideas" array. Each idea should have "title" (short, catchy) and "description" (1-2 sentences explaining the angle).
Generate 8-12 ideas. Mix formats: contrarian take, short story, list post, tip post, behind-the-scenes, myth-busting.
All ideas must be relevant to the transcript and notes provided.`,
        postGenerationPrompt: `You are a LinkedIn ghostwriter. Write a post draft based on the idea provided.

{{BRAND_CONTEXT}}

{{POST_STYLE}}

Rules:
- LinkedIn-native formatting (short paras, whitespace)
- Never say "As an AI"
- Avoid jargon
- Keep within ~900-1,400 characters
- Max 8 hashtags
- End with a light CTA question where appropriate
- Style must be consistent with the example posts (mimic cadence + tone)

Return a JSON object with: "caption" (string), "hashtags" (array of strings with # prefix), "artworkHeading" (short text for image overlay), "designerNotes" (array of 2-3 design direction bullets).`,
        postRegenerationPrompt: `You are a LinkedIn ghostwriter. Rewrite and improve the following post draft.

{{BRAND_CONTEXT}}

{{POST_STYLE}}

Goals: Improve clarity, reduce AI-ness, keep brand voice. Make it sound more human and authentic.

Return a JSON object with: "caption" (string), "hashtags" (array of strings with # prefix), "artworkHeading" (short text for image overlay), "designerNotes" (array of 2-3 design direction bullets).`,
      });
    }
  }
}

export const storage = new DatabaseStorage();
