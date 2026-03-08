import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { storage } from "../server/storage";
import type { BrandVoice, MonthlyIntake, Idea, PostDraft } from "@shared/schema";

let testBrand: BrandVoice;

beforeAll(async () => {
  await storage.seed();
  testBrand = await storage.createBrandVoice({
    name: "__test_brand__",
    mission: "Test brand for automated tests",
    audience: "Test audience",
    tone: ["Professional"],
    doRules: ["Be concise"],
    dontRules: ["No fluff"],
    bannedPhrases: ["Synergy"],
    ctaStyle: "Ask a question",
    overviewText: "Test overview",
    writingStyleText: "Test writing style",
    strictRulesText: "Test strict rules",
  });
});

afterAll(async () => {
  if (testBrand) {
    await storage.deleteBrandVoice(testBrand.id);
  }
});

describe("Storage: Brand Voice CRUD", () => {
  it("lists all brands", async () => {
    const brands = await storage.getAllBrands();
    expect(Array.isArray(brands)).toBe(true);
    expect(brands.length).toBeGreaterThanOrEqual(1);
  });

  it("gets a brand by ID", async () => {
    const brand = await storage.getBrandVoice(testBrand.id);
    expect(brand).toBeDefined();
    expect(brand!.id).toBe(testBrand.id);
    expect(brand!.name).toBe("__test_brand__");
  });

  it("returns undefined for non-existent brand", async () => {
    const brand = await storage.getBrandVoice(999999);
    expect(brand).toBeUndefined();
  });

  it("creates and deletes a brand", async () => {
    const newBrand = await storage.createBrandVoice({
      name: "__test_deletion__",
      mission: "Testing only",
    });
    expect(newBrand.id).toBeDefined();
    expect(newBrand.name).toBe("__test_deletion__");

    await storage.deleteBrandVoice(newBrand.id);
    const deleted = await storage.getBrandVoice(newBrand.id);
    expect(deleted).toBeUndefined();
  });

  it("updates a brand", async () => {
    const newBrand = await storage.createBrandVoice({ name: "__test_update__" });
    const updated = await storage.updateBrandVoice(newBrand.id, {
      name: "__test_updated__",
      mission: "Updated mission",
    });
    expect(updated.name).toBe("__test_updated__");
    expect(updated.mission).toBe("Updated mission");

    await storage.deleteBrandVoice(newBrand.id);
  });

  it("cascade deletes intakes, ideas, and drafts when deleting a brand", async () => {
    const brand = await storage.createBrandVoice({ name: "__test_cascade__" });
    const intake = await storage.createIntake({
      brandVoiceId: brand.id,
      transcriptText: "Cascade test transcript",
      targetMonth: "2026-01",
    });
    const idea = await storage.createIdea({
      monthlyIntakeId: intake.id,
      title: "Cascade Idea",
      description: "Will be cascade deleted",
      included: true,
    });
    const draft = await storage.createPostDraft({
      ideaId: idea.id,
      title: "Cascade Draft",
      caption: "Will be cascade deleted",
    });

    await storage.deleteBrandVoice(brand.id);

    expect(await storage.getBrandVoice(brand.id)).toBeUndefined();
    expect(await storage.getIntake(intake.id)).toBeUndefined();
    expect(await storage.getIdea(idea.id)).toBeUndefined();
    expect(await storage.getPostDraft(draft.id)).toBeUndefined();
  });
});

describe("Storage: Intake CRUD", () => {
  let testIntake: MonthlyIntake;

  it("creates an intake", async () => {
    testIntake = await storage.createIntake({
      brandVoiceId: testBrand.id,
      transcriptText: "Test transcript for testing purposes.",
      notes: "Test notes",
      targetMonth: "2099-01",
    });
    expect(testIntake.id).toBeDefined();
    expect(testIntake.transcriptText).toBe("Test transcript for testing purposes.");
    expect(testIntake.targetMonth).toBe("2099-01");
  });

  it("lists intakes by brand", async () => {
    const intakes = await storage.getIntakes(testBrand.id);
    expect(Array.isArray(intakes)).toBe(true);
    const found = intakes.find((i) => i.id === testIntake.id);
    expect(found).toBeDefined();
  });

  it("gets an intake by ID", async () => {
    const intake = await storage.getIntake(testIntake.id);
    expect(intake).toBeDefined();
    expect(intake!.id).toBe(testIntake.id);
  });

  it("returns undefined for non-existent intake", async () => {
    const intake = await storage.getIntake(999999);
    expect(intake).toBeUndefined();
  });
});

describe("Storage: Ideas CRUD", () => {
  let testIntake: MonthlyIntake;
  let testIdea: Idea;

  beforeAll(async () => {
    testIntake = await storage.createIntake({
      brandVoiceId: testBrand.id,
      transcriptText: "Idea test transcript",
      notes: "",
      targetMonth: "2099-02",
    });
  });

  it("creates a single idea", async () => {
    testIdea = await storage.createIdea({
      monthlyIntakeId: testIntake.id,
      title: "Test Idea Title",
      description: "A test idea for validation.",
      included: true,
    });
    expect(testIdea.id).toBeDefined();
    expect(testIdea.title).toBe("Test Idea Title");
  });

  it("creates multiple ideas in bulk", async () => {
    const bulkIdeas = await storage.createIdeas([
      { monthlyIntakeId: testIntake.id, title: "Bulk Idea 1", description: "First", included: true },
      { monthlyIntakeId: testIntake.id, title: "Bulk Idea 2", description: "Second", included: true },
    ]);
    expect(bulkIdeas.length).toBe(2);
  });

  it("gets ideas by intake", async () => {
    const ideasList = await storage.getIdeasByIntake(testIntake.id);
    expect(ideasList.length).toBe(3);
  });

  it("gets ideas by brand", async () => {
    const ideasList = await storage.getIdeasByBrand(testBrand.id);
    expect(Array.isArray(ideasList)).toBe(true);
    expect(ideasList.length).toBeGreaterThanOrEqual(3);
  });

  it("updates an idea", async () => {
    const updated = await storage.updateIdea(testIdea.id, {
      title: "Updated Idea Title",
      included: false,
    });
    expect(updated.title).toBe("Updated Idea Title");
    expect(updated.included).toBe(false);
  });

  it("deletes an idea and its post drafts", async () => {
    const tempIdea = await storage.createIdea({
      monthlyIntakeId: testIntake.id,
      title: "To Delete",
      description: "Will be deleted",
      included: true,
    });
    const tempDraft = await storage.createPostDraft({
      ideaId: tempIdea.id,
      title: "Draft for deleted idea",
      caption: "Should be cascade deleted",
    });

    await storage.deleteIdea(tempIdea.id);

    expect(await storage.getIdea(tempIdea.id)).toBeUndefined();
    expect(await storage.getPostDraft(tempDraft.id)).toBeUndefined();
  });
});

describe("Storage: Post Drafts CRUD", () => {
  let testIntake: MonthlyIntake;
  let testIdea: Idea;
  let testDraft: PostDraft;

  beforeAll(async () => {
    testIntake = await storage.createIntake({
      brandVoiceId: testBrand.id,
      transcriptText: "Draft test transcript",
      notes: "",
      targetMonth: "2099-03",
    });
    testIdea = await storage.createIdea({
      monthlyIntakeId: testIntake.id,
      title: "Draft Test Idea",
      description: "Testing post drafts",
      included: true,
    });
  });

  it("creates a post draft", async () => {
    testDraft = await storage.createPostDraft({
      ideaId: testIdea.id,
      title: "Test Draft Title",
      caption: "This is a test caption for the post.",
      instructions: "Test instructions",
      artworkHeading: "Test Heading",
      designerNotes: ["Note 1", "Note 2"],
      status: "DRAFT",
      style: "Educational Post",
    });
    expect(testDraft.id).toBeDefined();
    expect(testDraft.caption).toBe("This is a test caption for the post.");
  });

  it("gets post drafts by brand", async () => {
    const drafts = await storage.getPostDraftsByBrand(testBrand.id);
    expect(Array.isArray(drafts)).toBe(true);
    const found = drafts.find((d) => d.id === testDraft.id);
    expect(found).toBeDefined();
  });

  it("gets a post draft by ID", async () => {
    const draft = await storage.getPostDraft(testDraft.id);
    expect(draft).toBeDefined();
    expect(draft!.id).toBe(testDraft.id);
  });

  it("returns undefined for non-existent draft", async () => {
    const draft = await storage.getPostDraft(999999);
    expect(draft).toBeUndefined();
  });

  it("updates a post draft", async () => {
    const updated = await storage.updatePostDraft(testDraft.id, {
      caption: "Updated caption",
      status: "APPROVED",
    });
    expect(updated.caption).toBe("Updated caption");
    expect(updated.status).toBe("APPROVED");
  });

  it("deletes a post draft", async () => {
    const tempDraft = await storage.createPostDraft({
      ideaId: testIdea.id,
      title: "To Delete Draft",
      caption: "Will be deleted",
    });
    await storage.deletePostDraft(tempDraft.id);
    const deleted = await storage.getPostDraft(tempDraft.id);
    expect(deleted).toBeUndefined();
  });
});

describe("Storage: Settings & Prompts", () => {
  it("gets integration settings", async () => {
    const settings = await storage.getIntegrationSettings();
    expect(settings).toBeDefined();
    expect(settings.id).toBeDefined();
  });

  it("upserts integration settings", async () => {
    const settings = await storage.upsertIntegrationSettings({
      mode: "ZAPIER",
      zapierWebhookUrl: "https://example.com/test-webhook",
    });
    expect(settings.mode).toBe("ZAPIER");
    expect(settings.zapierWebhookUrl).toBe("https://example.com/test-webhook");
  });

  it("gets prompt templates", async () => {
    const pt = await storage.getPromptTemplates();
    expect(pt).toBeDefined();
    expect(pt.ideaExtractionPrompt).toBeTruthy();
    expect(pt.postGenerationPrompt).toBeTruthy();
  });

  it("upserts prompt templates", async () => {
    const original = await storage.getPromptTemplates();
    const updated = await storage.upsertPromptTemplates({
      ideaExtractionModel: "openai/gpt-4o-mini",
    });
    expect(updated.ideaExtractionModel).toBe("openai/gpt-4o-mini");
    expect(updated.ideaExtractionPrompt).toBe(original.ideaExtractionPrompt);
  });
});

describe("Storage: LLM Logs", () => {
  it("creates and retrieves LLM logs", async () => {
    const log = await storage.createLlmLog({
      requestType: "test_automated",
      model: "openai/gpt-4o-mini",
      promptMessage: "Test prompt from automated tests",
      responseMessage: "Test response",
      promptTokens: 10,
      completionTokens: 20,
      totalTokens: 30,
      cost: 0.001,
      durationMs: 500,
    });
    expect(log.id).toBeDefined();

    const { logs, total } = await storage.getLlmLogs(10, 0);
    expect(total).toBeGreaterThanOrEqual(1);
    const found = logs.find((l) => l.id === log.id);
    expect(found).toBeDefined();
    expect(found!.requestType).toBe("test_automated");
  });
});
