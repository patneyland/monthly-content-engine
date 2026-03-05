import { eq, inArray, desc, sql } from "drizzle-orm";
import { db } from "./db";
import {
  brandVoice,
  monthlyIntake,
  ideas,
  postDrafts,
  integrationSettings,
  promptTemplates,
  llmRequestLogs,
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
  type LlmRequestLog,
  type InsertLlmRequestLog,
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
  getIdea(id: number): Promise<Idea | undefined>;
  getIdeasByIntake(intakeId: number): Promise<Idea[]>;
  getIdeasByBrand(brandVoiceId: number): Promise<Idea[]>;
  updateIdea(id: number, data: Partial<InsertIdea>): Promise<Idea>;
  deleteIdea(id: number): Promise<void>;

  createPostDraft(data: InsertPostDraft): Promise<PostDraft>;
  getPostDraftsByBrand(brandVoiceId: number): Promise<PostDraft[]>;
  getPostDraft(id: number): Promise<PostDraft | undefined>;
  updatePostDraft(id: number, data: Partial<InsertPostDraft & { status: string; loomlyPostId: string | null; loomlyUrl: string | null }>): Promise<PostDraft>;
  deletePostDraft(id: number): Promise<void>;

  getIntegrationSettings(): Promise<IntegrationSettings>;
  upsertIntegrationSettings(data: InsertIntegrationSettings): Promise<IntegrationSettings>;

  getPromptTemplates(): Promise<PromptTemplates>;
  upsertPromptTemplates(data: InsertPromptTemplates): Promise<PromptTemplates>;

  clearIdeasByBrand(brandVoiceId: number): Promise<number>;
  clearDraftsByBrand(brandVoiceId: number): Promise<number>;

  createLlmLog(data: InsertLlmRequestLog): Promise<LlmRequestLog>;
  getLlmLogs(limit?: number, offset?: number): Promise<{ logs: LlmRequestLog[]; total: number }>;
  clearLlmLogs(): Promise<void>;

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

  async getIdea(id: number): Promise<Idea | undefined> {
    const [row] = await db.select().from(ideas).where(eq(ideas.id, id));
    return row;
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
      .orderBy(desc(ideas.id));
  }

  async updateIdea(id: number, data: Partial<InsertIdea>): Promise<Idea> {
    const [row] = await db.update(ideas).set(data).where(eq(ideas.id, id)).returning();
    return row;
  }

  async deleteIdea(id: number): Promise<void> {
    await db.delete(postDrafts).where(eq(postDrafts.ideaId, id));
    await db.delete(ideas).where(eq(ideas.id, id));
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
      .orderBy(desc(postDrafts.updatedAt));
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

  async deletePostDraft(id: number): Promise<void> {
    await db.delete(postDrafts).where(eq(postDrafts.id, id));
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

  async clearIdeasByBrand(brandVoiceId: number): Promise<number> {
    const intakes = await this.getIntakes(brandVoiceId);
    const intakeIds = intakes.map(i => i.id);
    if (intakeIds.length === 0) return 0;
    const ideasList = await db.select().from(ideas).where(inArray(ideas.monthlyIntakeId, intakeIds));
    const ideaIds = ideasList.map(i => i.id);
    if (ideaIds.length === 0) return 0;
    await db.delete(postDrafts).where(inArray(postDrafts.ideaId, ideaIds));
    await db.delete(ideas).where(inArray(ideas.id, ideaIds));
    return ideaIds.length;
  }

  async clearDraftsByBrand(brandVoiceId: number): Promise<number> {
    const ideasList = await this.getIdeasByBrand(brandVoiceId);
    const ideaIds = ideasList.map(i => i.id);
    if (ideaIds.length === 0) return 0;
    const drafts = await db.select().from(postDrafts).where(inArray(postDrafts.ideaId, ideaIds));
    if (drafts.length === 0) return 0;
    await db.delete(postDrafts).where(inArray(postDrafts.ideaId, ideaIds));
    return drafts.length;
  }

  async createLlmLog(data: InsertLlmRequestLog): Promise<LlmRequestLog> {
    const [row] = await db.insert(llmRequestLogs).values(data).returning();
    return row;
  }

  async getLlmLogs(limit = 50, offset = 0): Promise<{ logs: LlmRequestLog[]; total: number }> {
    const logs = await db.select().from(llmRequestLogs)
      .orderBy(desc(llmRequestLogs.createdAt))
      .limit(limit)
      .offset(offset);
    const [countResult] = await db.select({ count: sql<number>`count(*)::int` }).from(llmRequestLogs);
    return { logs, total: countResult?.count || 0 };
  }

  async clearLlmLogs(): Promise<void> {
    await db.delete(llmRequestLogs);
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
        overviewText: `Mission: To empower solo founders to build sustainable businesses without burnout.\n\nAudience: Early-stage SaaS founders, indie hackers, and creative entrepreneurs.`,
        writingStyleText: `Tone: Professional, Direct, Empathetic\n\nExample Posts:\n---\nI used to think working 80 hours a week was a badge of honor.\n\nI was wrong.\n\nHere's what happened when I cut my hours in half...\n\n---\nThe best marketing strategy isn't ads. It's building a product people actually want.\n\nStop shouting. Start listening.`,
        strictRulesText: `Do:\n- Use short paragraphs\n- Focus on actionable advice\n- Share personal failures\n\nDon't:\n- No corporate jargon\n- Don't use 'delve' or 'landscape'\n- No clickbait\n\nBanned phrases: Game-changer, Revolutionary, Synergy, Thought leader\n\nCTA style: Ask a specific question related to the reader's experience.\n\nHashtag rules: Max 3-5 hashtags, specific to the niche.`,
      });
    }

    const existingCargonet = brands.find(b => b.name === "Cargonet");
    if (!existingCargonet) {
      await this.createBrandVoice({
        name: "Cargonet",
        mission: "",
        audience: "",
        tone: [],
        postStyles: [
          { name: "Educational Post Inspo", description: "(Start with the Contrarian Hook - to grab the readers attention)\n\u201CDangerous goods do not go wrong because people do not care.\u201D\n\n\n\n(Then go to The \"Assumption\" Trap, to build immediate relatability)\n\u201CThey go wrong because people assume:\u201D\n\n\n\n(Add in value with Visual Micro-Friction)\n\u201CI have done this before.\nIt is the same product as last time.\u201D\nThe MSDS should still be fine.\u201D\n\n\n\nAnd that is how shipments get stopped. All it takes is:\n\u2192 One expired document\n\u2192 One digit wrong in a UN code\n\u2192 One airline restriction no one checked\n\n\n\n(The Stakes (The Pivot)\n\u201CSuddenly, \u201Cready-to-fly\u201D cargo is grounded and everyone is scrambling for answers.\u201D\n\n\n\n(The Low-Friction Sell)\n\u201CThis is where having the right wholesaler behind you matters. We work directly with the airlines, double-check the documentation and flag issues before they become problems \u2013 not to slow you down, but to make sure your shipment actually moves when it should.\n\n\n\n(End with The \"Golden Rule\" Outro)\n\"When it comes to DG, small details cause the biggest delays. Prevention is always faster than recovery.\n\n" },
          { name: "Personal Employee Post Inspo", description: "(Start with The \"Common Enemy Trend Hook)\n\u201CEvery time I scroll through LinkedIn, I see the same message: \"The future of our industry is AI, automation, and \u2018touchless\u2019 booking.\"\n\n\n\n(The \"Real-World\" Pressure Test Example)\nThey might be right. But until a computer can calm down a stressed client, or negotiate a favour from a duty manager at 4.45pm on a Friday, I\u2019m backing \ud835\uddf5\ud835\uddf2\ud835\uddfc\ud835\uddf5\ud835\uddf9\ud835\uddf2. \ud83d\ude05\n\n\n\n(Identify the Core Pain Point)\nI don\u2019t want our customers getting stuck in a voicemail loop or waiting 24 hours for a generic email response. When you\u2019re moving freight, silence is the most stressful thing in the world.\n\n\n\n(Balanced, realistic Positioning)\nWe invest in tech, of course. But I\u2019ll always invest more into the team that picks up the phone when the tech doesn\u2019t work.\n\n\n\n(End on The \"Golden Rule\" Anchor)\nTechnology should be used as a tool, not a replacement for service." },
          { name: "Sales post Inspo", description: "(Start with The \"Identity\" Hook)\n\"Stop being the \"Firefighter\" in your own business. \ud83d\ude92\"\n\n\n\n(Next - The \"Noble Effort\" Validation)\n\"We\u2019ve seen it a million times \u2013 brilliant forwarders who get stuck in the weeds.\"\n\n\n\n(The Opportunity Cost (The \"Aha!\" Moment)\n\"The \u2018DIY\u2019 approach feels like saving money. In reality, it\u2019s costing you your next big contract.\"\n\n\n\n(The \"Infrastructure\" Bridge)\n\u201CWhen you partner with Cargonet Ltd, you aren\u2019t just \"outsourcing\" control to a wholesaler. You\u2019re gaining an entire department.\n\n\n\n(The \u201CMeat\u201D of the post)\nImagine having a finance team that manages the airline bills. An ops team that flags DG errors before they become grounded cargo. And the total volume leverage to get your shipment moved when the \"system\" says no.\n\n\n\n(The \"Ownership\" Tagline)\n\"We\u2019ll handle the uplift. You handle the growth. \ud83e\udd1d\" Let\u2019s get your next shipment moving:\n\n\n\n\ud83d\udcde London: 01276 543641\n\ud83d\udce7 sales@cargo-net.co.uk\n\u2013\u2013\u2013\u2013\u2013\u2013\u2013\u2013\u2013\u2013\u2013\u2013\u2013\u2013\u2013\u2013\u2013\u2013\u2013\u2013\u2013\u2013\u2013\u2013\u2013\n\ud83d\udcde Manchester: 0161 383 2558\n\ud83d\udce7 mansales@cargo-net.co.uk\n\n" },
          { name: "Employee News post inspo", description: "\"Today we are welcoming Luke Sancese to the Manchester team. \ud83e\udd1d\n\n\n\nLuke joins us as a Sales and Operations Agent, bringing years of air freight experience and deep industry knowledge to the office. He understands exactly what it takes to keep cargo moving and how to support forwarders when things get busy.\n\n\n\nIt is great to have another pair of experienced hands on the desk to help manage your bookings and keep our service standards high. Welcome to Cargonet, Luke!\n\n" },
          { name: "Public Holidays & Celebrations Inspo", description: "(Use an upbeat, fun, quick-whitted, dry english sense of humour for these posts, don\u2019t follow this exact structure - switch it up)\n\n\n\nExample 1:\n\n\n\n\"New year, same mission: move cargo smoothly and make life a bit easier for the people behind it. \u2728\n\n\n\nTo every freight forwarder we worked with in 2025, thank you for trusting us with your shipments! Wishing you, your teams and your families a healthy, happy and successful year ahead.\n\n\n\nHappy New Year from everyone at Cargonet! \ud83e\udd42" },
        ],
        doRules: [],
        dontRules: [],
        bannedPhrases: [],
        ctaStyle: "",
        hashtagRules: "",
        examples: [],
        overviewText: `Overview You create well-written, conversational, engaging LinkedIn captions for Cargonet \u2013 a 100% neutral air freight wholesaler that helps freight forwarders secure reliable capacity without delays or admin overload.\n\n\n\nCargonet gives forwarders fast access to multiple airline options and real people, not portals or call centres. The aim is to help freight forwarders move air cargo seamlessly while keeping their own customers happy.\n\n\n\nPrimary audience: freight forwarders (operations, export teams, managers and owners).\n\n\n\nThey typically face:\n\n\n\n- Calling multiple airlines just to get one workable quote\n- Confusing pricing structures that make comparisons difficult\n- Excessive admin and compliance checks that slow down shipments\n- Increasing automation, where answers and updates hide behind portals and a struggle to get hold of anyone\n\n\n\nHow Cargonet Helps:\n\n\n\n- 100% neutral wholesaler, we only work with freight forwarders\n- Fast access to multiple airline options \u2013 no waiting hours for responses\n- Personal, consistent contact \u2013 the team you speak to first time is the person you speak to next time, no re-explaining your needs on every call\n- Rates that balance cost with reliability and performance, not just the lowest number - we quote with a conscience\n- End-to-end compliance support so forwarders can focus on their own customers Cargonets USPs: - Personal service in an automated world: real people answering within three rings, not portals or automated replies\n- Capacity with context: rates and routings explained clearly so forwarders can make informed choices\n- Reliability over gimmicks: focus on on-time uplift, sensible cut-offs and honest transit expectations\n- Protection from admin overload: airline requirements, documentation and compliance managed behind the scenes\n\n\n\nServices (High Level):\n\n\n\n- Air freight wholesale capacity sourced from multiple airlines\n- Neutral rates and routings tailored to freight forwarders with our worldwide buying power\n- Dangerous goods and specialist cargo support\n- Guidance on routings, cut-offs and service options for time-sensitive cargo`,
        writingStyleText: "",
        strictRulesText: `1) Use UK English Spellings, not US.\n2) Avoid corporate words like 'maximise', 'elevate', 'empower', 'solution driven'.\n3) No vague claims - always explain an opinion or a point\n4) Mix captions formats and structures when making suggestions.\n5) When using listicles, they must run from shortest line to longest line.\n6) The rocket emoji is banned.\n7) Do not use the words 'drama', 'fuss' or 'fluff in captions'.\n\ud83d\ude0e With every caption, also provide five artwork heading and subheading options.\n9) Your tone should be approachable and down to earth, not robotic and arrogant.\n10) Use UK freight terminology and 'lingo.'\n11) Never use the phrase: "It\u2019s not about X, it\u2019s about Y"`,
      });
    }

    const defaultBrand = brands.find(b => b.name === "Default Brand");
    if (defaultBrand && !defaultBrand.overviewText) {
      await this.updateBrandVoice(defaultBrand.id, {
        name: defaultBrand.name,
        overviewText: `Mission: To empower solo founders to build sustainable businesses without burnout.\n\nAudience: Early-stage SaaS founders, indie hackers, and creative entrepreneurs.`,
        writingStyleText: `Tone: Professional, Direct, Empathetic\n\nExample Posts:\n---\nI used to think working 80 hours a week was a badge of honor.\n\nI was wrong.\n\nHere's what happened when I cut my hours in half...\n\n---\nThe best marketing strategy isn't ads. It's building a product people actually want.\n\nStop shouting. Start listening.`,
        strictRulesText: `Do:\n- Use short paragraphs\n- Focus on actionable advice\n- Share personal failures\n\nDon't:\n- No corporate jargon\n- Don't use 'delve' or 'landscape'\n- No clickbait\n\nBanned phrases: Game-changer, Revolutionary, Synergy, Thought leader\n\nCTA style: Ask a specific question related to the reader's experience.\n\nHashtag rules: Max 3-5 hashtags, specific to the niche.`,
      });
    }

    const pt = await this.getPromptTemplates();
    if (pt.ideaExtractionPrompt === "") {
      await this.upsertPromptTemplates({
        ideaExtractionPrompt: `You are a LinkedIn content strategist. Extract post ideas from a monthly call transcript.

{{BRAND_CONTEXT}}

TRANSCRIPT:
{{TRANSCRIPT}}

NOTES:
{{NOTES}}

Return a JSON object with an "ideas" array. Each idea should have "title" (short, catchy) and "description" (1-2 sentences explaining the angle).
Generate 8-12 ideas. Mix formats: contrarian take, short story, list post, tip post, behind-the-scenes, myth-busting.
All ideas must be relevant to the transcript and notes provided.`,
        postGenerationPrompt: `You are a LinkedIn ghostwriter. Write a post draft based on the idea provided.

{{BRAND_CONTEXT}}

{{POST_STYLE}}

IDEA TITLE: {{IDEA_TITLE}}
IDEA DESCRIPTION: {{IDEA_DESCRIPTION}}

ADDITIONAL INSTRUCTIONS: {{INSTRUCTIONS}}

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

CURRENT DRAFT:
{{CURRENT_DRAFT}}

IDEA TITLE: {{IDEA_TITLE}}

ADDITIONAL INSTRUCTIONS: {{INSTRUCTIONS}}

Goals: Improve clarity, reduce AI-ness, keep brand voice. Make it sound more human and authentic.

Return a JSON object with: "caption" (string), "hashtags" (array of strings with # prefix), "artworkHeading" (short text for image overlay), "designerNotes" (array of 2-3 design direction bullets).`,
        editDraftPrompt: `You are a LinkedIn ghostwriter. Edit the following post draft according to the user's instructions.

{{BRAND_CONTEXT}}

{{POST_STYLE}}

CURRENT DRAFT:
{{CURRENT_DRAFT}}

IDEA TITLE: {{IDEA_TITLE}}

The user wants to make the following changes:
{{EDIT_INSTRUCTIONS}}

Goals: Apply the user's requested changes while maintaining brand voice and quality. Keep the overall structure unless the user asks to change it.

Return a JSON object with: "caption" (string), "hashtags" (array of strings with # prefix), "artworkHeading" (short text for image overlay), "designerNotes" (array of 2-3 design direction bullets).`,
      });
    }
  }
}

export const storage = new DatabaseStorage();
