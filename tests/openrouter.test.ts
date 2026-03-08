import { describe, it, expect, beforeAll } from "vitest";
import {
  extractIdeas,
  generatePost,
  regeneratePost,
  editPost,
  testLLMConnection,
  buildBrandContext,
  buildOverview,
  buildWritingStyle,
  buildStrictRules,
} from "../server/openrouter";
import { storage } from "../server/storage";
import type { BrandVoice, PromptTemplates } from "@shared/schema";

const hasApiKey = !!process.env.OPENROUTER_API_KEY;
const RUNS_PER_PROMPT = 8;

const MODEL_POOL = [
  "openai/gpt-4o-mini",
  "openai/gpt-4o",
  "google/gemini-2.0-flash-001",
  "anthropic/claude-3.5-haiku",
  "anthropic/claude-sonnet-4.5",
  "deepseek/deepseek-chat",
];

function pickRandomModels(count: number): string[] {
  const models: string[] = [];
  for (let i = 0; i < count; i++) {
    models.push(MODEL_POOL[Math.floor(Math.random() * MODEL_POOL.length)]);
  }
  return models;
}

function withModel(base: PromptTemplates, field: keyof PromptTemplates, model: string): PromptTemplates {
  return { ...base, [field]: model };
}

let brandVoiceData: BrandVoice;
let prompts: PromptTemplates;

let ideaModels: string[];
let generateModels: string[];
let regenerateModels: string[];
let editModels: string[];

beforeAll(async () => {
  await storage.seed();
  const brands = await storage.getAllBrands();
  brandVoiceData = brands[0];
  prompts = await storage.getPromptTemplates();

  ideaModels = pickRandomModels(RUNS_PER_PROMPT);
  generateModels = pickRandomModels(RUNS_PER_PROMPT);
  regenerateModels = pickRandomModels(RUNS_PER_PROMPT);
  editModels = pickRandomModels(RUNS_PER_PROMPT);

  console.log("[Test Models]", {
    ideaExtraction: ideaModels,
    postGeneration: generateModels,
    postRegeneration: regenerateModels,
    editDraft: editModels,
  });
});

describe("Brand Context Builders", () => {
  it("buildOverview returns non-empty string", () => {
    const result = buildOverview(brandVoiceData);
    expect(result).toBeTruthy();
    expect(typeof result).toBe("string");
  });

  it("buildWritingStyle returns non-empty string", () => {
    const result = buildWritingStyle(brandVoiceData);
    expect(result).toBeTruthy();
    expect(typeof result).toBe("string");
  });

  it("buildStrictRules returns non-empty string", () => {
    const result = buildStrictRules(brandVoiceData);
    expect(result).toBeTruthy();
    expect(typeof result).toBe("string");
  });

  it("buildBrandContext includes all sections", () => {
    const result = buildBrandContext(brandVoiceData);
    expect(result).toContain("BRAND VOICE GUIDELINES");
    expect(typeof result).toBe("string");
    expect(result.length).toBeGreaterThan(50);
  });
});

describe.skipIf(!hasApiKey)("OpenRouter LLM Connection", () => {
  it("testLLMConnection succeeds with valid API key", async () => {
    const result = await testLLMConnection();
    expect(result.success).toBe(true);
    expect(result.message).toContain("successful");
  });
});

describe.skipIf(!hasApiKey).concurrent("Idea Extraction — Multi-Model", () => {
  const sampleTranscript = `
    Today we discussed several key topics for our LinkedIn content strategy.
    First, we talked about the importance of authenticity in personal branding.
    Many founders struggle with showing vulnerability on social media.
    We also covered how to handle negative feedback publicly.
    Another topic was the myth that you need to post every day to grow on LinkedIn.
    Finally, we discussed how storytelling can transform a boring product update into engaging content.
  `;
  const notes = "Focus on actionable takeaways. Target audience is early-stage founders.";

  for (let i = 0; i < RUNS_PER_PROMPT; i++) {
    it(`run ${i + 1}/${RUNS_PER_PROMPT} — extracts ideas`, async () => {
      const model = ideaModels[i];
      console.log(`[Idea Extraction ${i + 1}] model: ${model}`);
      const p = withModel(prompts, "ideaExtractionModel", model);

      const ideas = await extractIdeas(sampleTranscript, notes, brandVoiceData, p);

      expect(Array.isArray(ideas)).toBe(true);
      expect(ideas.length).toBeGreaterThanOrEqual(3);

      for (const idea of ideas) {
        expect(idea).toHaveProperty("title");
        expect(idea).toHaveProperty("description");
        expect(typeof idea.title).toBe("string");
        expect(typeof idea.description).toBe("string");
        expect(idea.title.length).toBeGreaterThan(0);
        expect(idea.description.length).toBeGreaterThan(0);
      }
    });
  }
});

describe.skipIf(!hasApiKey).concurrent("Post Generation — Multi-Model", () => {
  for (let i = 0; i < RUNS_PER_PROMPT; i++) {
    it(`run ${i + 1}/${RUNS_PER_PROMPT} — generates a post draft`, async () => {
      const model = generateModels[i];
      console.log(`[Post Generation ${i + 1}] model: ${model}`);
      const p = withModel(prompts, "postGenerationModel", model);

      const result = await generatePost(
        "Why Vulnerability Wins on LinkedIn",
        "Founders who share real struggles get more engagement than those who only share wins. Explore why authenticity builds trust.",
        "Keep it under 1000 characters",
        "",
        brandVoiceData,
        p
      );

      expect(result).toHaveProperty("caption");
      expect(result).toHaveProperty("artworkHeading");
      expect(result).toHaveProperty("designerNotes");
      expect(typeof result.caption).toBe("string");
      expect(result.caption.length).toBeGreaterThan(20);
      expect(typeof result.artworkHeading).toBe("string");
      expect(result.artworkHeading.length).toBeGreaterThan(0);
      expect(Array.isArray(result.designerNotes)).toBe(true);
      expect(result.designerNotes.length).toBeGreaterThanOrEqual(1);
    });
  }
});

describe.skipIf(!hasApiKey).concurrent("Post Regeneration — Multi-Model", () => {
  const currentCaption = `I used to think hustle culture was the answer.

Work more. Sleep less. Grind until you make it.

But here's what nobody tells you: burnout doesn't announce itself. It sneaks up on you.

One day you're "crushing it." The next, you can't get out of bed.

The turning point for me? Realizing that sustainable growth beats explosive growth every time.

What's your take on work-life balance as a founder?`;

  for (let i = 0; i < RUNS_PER_PROMPT; i++) {
    it(`run ${i + 1}/${RUNS_PER_PROMPT} — regenerates a draft`, async () => {
      const model = regenerateModels[i];
      console.log(`[Post Regeneration ${i + 1}] model: ${model}`);
      const p = withModel(prompts, "postRegenerationModel", model);

      const result = await regeneratePost(
        currentCaption,
        "The Burnout Trap",
        "Make it more conversational and add a stronger hook",
        "",
        brandVoiceData,
        p
      );

      expect(result).toHaveProperty("caption");
      expect(result).toHaveProperty("artworkHeading");
      expect(result).toHaveProperty("designerNotes");
      expect(typeof result.caption).toBe("string");
      expect(result.caption.length).toBeGreaterThan(20);
      expect(result.caption).not.toBe(currentCaption);
    });
  }
});

describe.skipIf(!hasApiKey).concurrent("Post Editing — Multi-Model", () => {
  const currentCaption = `Most founders think they need a perfect product before launching.

They spend months polishing features nobody asked for.

Here's the truth: your first version should embarrass you a little.

Ship fast. Get feedback. Iterate.

The market doesn't care about perfection. It cares about solving real problems.

What's one feature you shipped before it was "ready"?`;

  for (let i = 0; i < RUNS_PER_PROMPT; i++) {
    it(`run ${i + 1}/${RUNS_PER_PROMPT} — edits a draft`, async () => {
      const model = editModels[i];
      console.log(`[Post Editing ${i + 1}] model: ${model}`);
      const p = withModel(prompts, "editDraftModel", model);

      const result = await editPost(
        currentCaption,
        "Ship Before You're Ready",
        "Make the hook more provocative and shorten the overall length by 30%",
        "",
        brandVoiceData,
        p
      );

      expect(result).toHaveProperty("caption");
      expect(result).toHaveProperty("artworkHeading");
      expect(result).toHaveProperty("designerNotes");
      expect(typeof result.caption).toBe("string");
      expect(result.caption.length).toBeGreaterThan(20);
      expect(result.caption).not.toBe(currentCaption);
    });
  }
});
