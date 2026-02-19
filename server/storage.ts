import { eq } from "drizzle-orm";
import { db } from "./db";
import {
  brandVoice,
  monthlyIntake,
  ideas,
  postDrafts,
  integrationSettings,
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
} from "@shared/schema";

export interface IStorage {
  getBrandVoice(): Promise<BrandVoice>;
  upsertBrandVoice(data: InsertBrandVoice): Promise<BrandVoice>;

  createIntake(data: InsertMonthlyIntake): Promise<MonthlyIntake>;
  getIntakes(): Promise<MonthlyIntake[]>;
  getIntake(id: number): Promise<MonthlyIntake | undefined>;

  createIdea(data: InsertIdea): Promise<Idea>;
  createIdeas(data: InsertIdea[]): Promise<Idea[]>;
  getIdeasByIntake(intakeId: number): Promise<Idea[]>;
  getAllIdeas(): Promise<Idea[]>;
  updateIdea(id: number, data: Partial<InsertIdea>): Promise<Idea>;

  createPostDraft(data: InsertPostDraft): Promise<PostDraft>;
  getPostDrafts(): Promise<PostDraft[]>;
  getPostDraft(id: number): Promise<PostDraft | undefined>;
  updatePostDraft(id: number, data: Partial<InsertPostDraft & { status: string; loomlyPostId: string | null; loomlyUrl: string | null }>): Promise<PostDraft>;

  getIntegrationSettings(): Promise<IntegrationSettings>;
  upsertIntegrationSettings(data: InsertIntegrationSettings): Promise<IntegrationSettings>;

  seed(): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  async getBrandVoice(): Promise<BrandVoice> {
    const [row] = await db.select().from(brandVoice).limit(1);
    if (!row) {
      const [created] = await db.insert(brandVoice).values({ id: 1 }).returning();
      return created;
    }
    return row;
  }

  async upsertBrandVoice(data: InsertBrandVoice): Promise<BrandVoice> {
    const existing = await this.getBrandVoice();
    const [updated] = await db
      .update(brandVoice)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(brandVoice.id, existing.id))
      .returning();
    return updated;
  }

  async createIntake(data: InsertMonthlyIntake): Promise<MonthlyIntake> {
    const [row] = await db.insert(monthlyIntake).values(data).returning();
    return row;
  }

  async getIntakes(): Promise<MonthlyIntake[]> {
    return db.select().from(monthlyIntake).orderBy(monthlyIntake.createdAt);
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

  async getAllIdeas(): Promise<Idea[]> {
    return db.select().from(ideas).orderBy(ideas.createdAt);
  }

  async updateIdea(id: number, data: Partial<InsertIdea>): Promise<Idea> {
    const [row] = await db.update(ideas).set(data).where(eq(ideas.id, id)).returning();
    return row;
  }

  async createPostDraft(data: InsertPostDraft): Promise<PostDraft> {
    const [row] = await db.insert(postDrafts).values(data).returning();
    return row;
  }

  async getPostDrafts(): Promise<PostDraft[]> {
    return db.select().from(postDrafts).orderBy(postDrafts.updatedAt);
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

  async seed(): Promise<void> {
    const bv = await this.getBrandVoice();
    if (bv.mission === "") {
      await this.upsertBrandVoice({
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
  }
}

export const storage = new DatabaseStorage();
