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

const FORCED_MODEL = process.env.TEST_MODEL || "";

const MODEL_POOL = [
  "openai/gpt-4o-mini",
  "openai/gpt-4o",
  "google/gemini-2.0-flash-001",
  "anthropic/claude-3.5-haiku",
  "deepseek/deepseek-chat",
];

function pickRandomModel(): string {
  if (FORCED_MODEL) return FORCED_MODEL;
  return MODEL_POOL[Math.floor(Math.random() * MODEL_POOL.length)];
}

function randomizePromptModels(base: PromptTemplates): PromptTemplates {
  const ideaExtractionModel = pickRandomModel();
  const postGenerationModel = pickRandomModel();
  const postRegenerationModel = pickRandomModel();
  const editDraftModel = pickRandomModel();

  console.log("[Test Models]", {
    ideaExtractionModel,
    postGenerationModel,
    postRegenerationModel,
    editDraftModel,
  });

  return {
    ...base,
    ideaExtractionModel,
    postGenerationModel,
    postRegenerationModel,
    editDraftModel,
  };
}

let brandVoiceData: BrandVoice;
let prompts: PromptTemplates;
let randomizedPrompts: PromptTemplates;

beforeAll(async () => {
  await storage.seed();
  const brands = await storage.getAllBrands();
  brandVoiceData = brands[0];
  prompts = await storage.getPromptTemplates();
  randomizedPrompts = randomizePromptModels(prompts);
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

describe.skipIf(!hasApiKey)("Idea Extraction (Real OpenRouter)", () => {
  it("extracts ideas from a sample transcript", async () => {
    const sampleTranscript = `
      Today we discussed several key topics for our LinkedIn content strategy.
      First, we talked about the importance of authenticity in personal branding.
      Many founders struggle with showing vulnerability on social media.
      We also covered how to handle negative feedback publicly.
      Another topic was the myth that you need to post every day to grow on LinkedIn.
      Finally, we discussed how storytelling can transform a boring product update into engaging content.
    `;
    const notes = "Focus on actionable takeaways. Target audience is early-stage founders.";

    const ideas = await extractIdeas(sampleTranscript, notes, brandVoiceData, randomizedPrompts);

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
});

describe.skipIf(!hasApiKey)("Post Generation (Real OpenRouter)", () => {
  it("generates a post draft from an idea", async () => {
    const result = await generatePost(
      "Why Vulnerability Wins on LinkedIn",
      "Founders who share real struggles get more engagement than those who only share wins. Explore why authenticity builds trust.",
      "Keep it under 1000 characters",
      "",
      brandVoiceData,
      randomizedPrompts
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
});

describe.skipIf(!hasApiKey)("Post Regeneration (Real OpenRouter)", () => {
  it("regenerates an existing draft with improvements", async () => {
    const currentCaption = `I used to think hustle culture was the answer.

Work more. Sleep less. Grind until you make it.

But here's what nobody tells you: burnout doesn't announce itself. It sneaks up on you.

One day you're "crushing it." The next, you can't get out of bed.

The turning point for me? Realizing that sustainable growth beats explosive growth every time.

What's your take on work-life balance as a founder?`;

    const result = await regeneratePost(
      currentCaption,
      "The Burnout Trap",
      "Make it more conversational and add a stronger hook",
      "",
      brandVoiceData,
      randomizedPrompts
    );

    expect(result).toHaveProperty("caption");
    expect(result).toHaveProperty("artworkHeading");
    expect(result).toHaveProperty("designerNotes");

    expect(typeof result.caption).toBe("string");
    expect(result.caption.length).toBeGreaterThan(20);
    expect(result.caption).not.toBe(currentCaption);
  });
});

describe.skipIf(!hasApiKey)("Post Editing (Real OpenRouter)", () => {
  it("edits a draft based on specific instructions", async () => {
    const currentCaption = `Most founders think they need a perfect product before launching.

They spend months polishing features nobody asked for.

Here's the truth: your first version should embarrass you a little.

Ship fast. Get feedback. Iterate.

The market doesn't care about perfection. It cares about solving real problems.

What's one feature you shipped before it was "ready"?`;

    const result = await editPost(
      currentCaption,
      "Ship Before You're Ready",
      "Make the hook more provocative and shorten the overall length by 30%",
      "",
      brandVoiceData,
      randomizedPrompts
    );

    expect(result).toHaveProperty("caption");
    expect(result).toHaveProperty("artworkHeading");
    expect(result).toHaveProperty("designerNotes");

    expect(typeof result.caption).toBe("string");
    expect(result.caption.length).toBeGreaterThan(20);
    expect(result.caption).not.toBe(currentCaption);
  });
});
