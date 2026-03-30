import type { BrandVoice, PromptTemplates } from "@shared/schema";
import { storage } from "./storage";

const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions";

interface OpenRouterResponse {
  choices: { message: { content: string } }[];
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
    cost?: number;
  };
}

async function callOpenRouter(
  messages: { role: string; content: string }[],
  responseFormat: Record<string, unknown> | null = { type: "json_object" },
  model = "openai/gpt-4o-mini",
  requestType = "unknown",
  maxRetries = 2
): Promise<string> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new Error("OPENROUTER_API_KEY is not set");
  }

  const body: Record<string, unknown> = {
    model,
    messages,
    temperature: 0.7,
    max_tokens: 4000,
  };

  if (responseFormat) {
    body.response_format = responseFormat;
  }

  let lastContent = "";
  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const startTime = Date.now();

    const res = await fetch(OPENROUTER_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
    });

    const durationMs = Date.now() - startTime;

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`OpenRouter API error (${res.status}): ${errText}`);
    }

    const data = await res.json() as OpenRouterResponse;
    const content = data.choices[0].message.content;
    lastContent = content;

    const promptTokens = data.usage?.prompt_tokens || 0;
    const completionTokens = data.usage?.completion_tokens || 0;
    const totalTokens = data.usage?.total_tokens || 0;

    const fullPrompt = messages.map(m => `[${m.role.toUpperCase()}]\n${m.content}`).join("\n\n---\n\n");

    try {
      await storage.createLlmLog({
        requestType,
        model,
        promptMessage: fullPrompt,
        responseMessage: content,
        promptTokens,
        completionTokens,
        totalTokens,
        cost: data.usage?.cost || 0,
        durationMs,
      });
    } catch (logErr) {
      console.error("Failed to log LLM request:", logErr);
    }

    try {
      JSON.parse(content);
      return content;
    } catch (err) {
      const sanitized = sanitizeJsonString(content);
      try {
        JSON.parse(sanitized);
        return sanitized;
      } catch (_) {
        lastError = err as Error;
        console.warn(`LLM returned non-JSON response (attempt ${attempt + 1}/${maxRetries + 1}): ${content.substring(0, 100)}...`);
      }
    }
  }

  throw new Error(`LLM failed to return valid JSON after ${maxRetries + 1} attempts. Last response started with: "${lastContent.substring(0, 80)}..."`);
}

function sanitizeJsonString(raw: string): string {
  let s = raw.trim();
  s = s.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  s = s.replace(/"(?:[^"\\]|\\.)*"/g, (match) => {
    return match
      .replace(/(?<!\\)\n/g, "\\n")
      .replace(/(?<!\\)\r/g, "\\r")
      .replace(/(?<!\\)\t/g, "\\t");
  });
  return s;
}

export function buildOverview(bv: BrandVoice): string {
  if (bv.overviewText) {
    return `OVERVIEW:\n${bv.overviewText}`;
  }
  const parts: string[] = [];
  if (bv.mission) parts.push(`Mission: ${bv.mission}`);
  if (bv.audience) parts.push(`Audience: ${bv.audience}`);
  return parts.join("\n");
}

export function buildWritingStyle(bv: BrandVoice): string {
  if (bv.writingStyleText) {
    return `WRITING STYLE:\n${bv.writingStyleText}`;
  }
  const parts: string[] = [];
  const tone = bv.tone as string[];
  if (tone.length) parts.push(`Tone: ${tone.join(", ")}`);
  const examples = bv.examples as string[];
  if (examples.length) {
    parts.push(`Example posts to emulate:\n${examples.map((ex, i) => `--- Example ${i + 1} ---\n${ex}`).join("\n\n")}`);
  }
  return parts.join("\n\n");
}

export function buildStrictRules(bv: BrandVoice): string {
  if (bv.strictRulesText) {
    return `STRICT RULES:\n${bv.strictRulesText}`;
  }
  const parts: string[] = [];
  const doRules = bv.doRules as string[];
  const dontRules = bv.dontRules as string[];
  const banned = bv.bannedPhrases as string[];
  if (doRules.length) parts.push(`Do: ${doRules.join("; ")}`);
  if (dontRules.length) parts.push(`Don't: ${dontRules.join("; ")}`);
  if (banned.length) parts.push(`Banned phrases: ${banned.join(", ")}`);
  if (bv.ctaStyle) parts.push(`CTA style: ${bv.ctaStyle}`);
  return parts.join("\n");
}

export function buildBrandContext(bv: BrandVoice): string {
  const sections: string[] = [];
  const overview = buildOverview(bv);
  if (overview) sections.push(overview);
  const style = buildWritingStyle(bv);
  if (style) sections.push(style);
  return `BRAND VOICE GUIDELINES:\n${sections.join("\n\n")}`;
}


function resolvePrompt(
  template: string,
  bv: BrandVoice,
  styleInfo?: { name: string; description: string } | null,
  dynamicVars?: Record<string, string>
): { systemPrompt: string; unresolvedVars: Record<string, string> } {
  let resolved = template.replaceAll("{{BRAND_CONTEXT}}", buildBrandContext(bv));
  resolved = resolved.replaceAll("{{OVERVIEW}}", buildOverview(bv));
  resolved = resolved.replaceAll("{{WRITING_STYLE}}", buildWritingStyle(bv));
  resolved = resolved.replaceAll("{{STRICT_RULES}}", buildStrictRules(bv));
  const postStyleBlock = styleInfo ? `POST TYPE: ${styleInfo.name}\n${styleInfo.description}` : "";
  resolved = resolved.replaceAll("{{POST_STYLE}}", postStyleBlock);
  const unresolvedVars: Record<string, string> = {};
  if (dynamicVars) {
    for (const [key, value] of Object.entries(dynamicVars)) {
      if (resolved.includes(`{{${key}}}`)) {
        resolved = resolved.replaceAll(`{{${key}}}`, value);
      } else {
        unresolvedVars[key] = value;
      }
    }
  }

  const strictRules = buildStrictRules(bv);
  if (strictRules) {
    resolved += `\n\n————————————————————————————————————————\n⚠️ MANDATORY RULES — NON-NEGOTIABLE ⚠️\nThe following rules override ALL other instructions. You MUST obey every single one. If your output violates ANY of these rules, it will be rejected. Read each rule carefully and check your output against them before responding.\n\n${strictRules}\n\nBefore returning your response, re-read every rule above and verify your caption does not break any of them.\n————————————————————————————————————————`;
  }

  return { systemPrompt: resolved, unresolvedVars };
}

const VAR_LABELS: Record<string, string> = {
  TRANSCRIPT: "TRANSCRIPT",
  NOTES: "NOTES",
  IDEA_TITLE: "IDEA TITLE",
  IDEA_DESCRIPTION: "IDEA DESCRIPTION",
  INSTRUCTIONS: "ADDITIONAL INSTRUCTIONS",
  CURRENT_DRAFT: "CURRENT DRAFT",
  EDIT_INSTRUCTIONS: "EDIT INSTRUCTIONS",
};

function buildUserMessage(unresolvedVars: Record<string, string>): string {
  const parts: string[] = [];
  for (const [key, value] of Object.entries(unresolvedVars)) {
    const label = VAR_LABELS[key] || key;
    parts.push(`${label}:\n${value}`);
  }
  return parts.length > 0 ? parts.join("\n\n") : "Please proceed with the instructions above.";
}

export async function extractIdeas(
  transcript: string,
  notes: string,
  brandVoiceData: BrandVoice,
  prompts: PromptTemplates
): Promise<{ title: string; description: string }[]> {
  const dynamicVars = {
    TRANSCRIPT: transcript,
    NOTES: notes || "None provided.",
  };
  const { systemPrompt, unresolvedVars } = resolvePrompt(prompts.ideaExtractionPrompt, brandVoiceData, null, dynamicVars);

  const messages = [
    { role: "system", content: systemPrompt },
    { role: "user", content: buildUserMessage(unresolvedVars) },
  ];

  const ideasSchema = {
    type: "json_schema",
    json_schema: {
      name: "ideas_extraction",
      strict: true,
      schema: {
        type: "object",
        properties: {
          ideas: {
            type: "array",
            items: {
              type: "object",
              properties: {
                title: { type: "string", description: "Short idea title" },
                description: { type: "string", description: "Brief idea description" },
              },
              required: ["title", "description"],
              additionalProperties: false,
            },
            description: "List of extracted content ideas",
          },
        },
        required: ["ideas"],
        additionalProperties: false,
      },
    },
  };

  const raw = await callOpenRouter(messages, ideasSchema, prompts.ideaExtractionModel || "openai/gpt-4o-mini", "idea_extraction");
  const parsed = JSON.parse(raw);
  return parsed.ideas || [];
}

const postSchema = {
  type: "json_schema",
  json_schema: {
    name: "post_draft",
    strict: true,
    schema: {
      type: "object",
      properties: {
        caption: { type: "string", description: "The post caption/body text" },
        artworkOptions: {
          type: "array",
          items: {
            type: "object",
            properties: {
              heading: { type: "string", description: "A short punchy H1 headline for artwork" },
              subtitle: { type: "string", description: "A brief subtitle or tagline below the heading" },
            },
            required: ["heading", "subtitle"],
            additionalProperties: false,
          },
          description: "5-10 different artwork heading and subtitle options",
        },
      },
      required: ["caption", "artworkOptions"],
      additionalProperties: false,
    },
  },
};

const carouselSchema = {
  type: "json_schema",
  json_schema: {
    name: "carousel_slides",
    strict: true,
    schema: {
      type: "object",
      properties: {
        slides: {
          type: "array",
          items: {
            type: "object",
            properties: {
              heading: { type: "string", description: "Slide heading text" },
              body: { type: "string", description: "Slide body text (1-3 sentences)" },
            },
            required: ["heading", "body"],
            additionalProperties: false,
          },
          description: "Carousel slide text content (typically 5-10 slides)",
        },
      },
      required: ["slides"],
      additionalProperties: false,
    },
  },
};

export async function generatePost(
  ideaTitle: string,
  ideaDescription: string,
  instructions: string,
  style: string,
  brandVoiceData: BrandVoice,
  prompts: PromptTemplates
): Promise<{
  caption: string;
  artworkOptions: { heading: string; subtitle: string }[];
}> {
  const styleInfo = style
    ? (brandVoiceData.postStyles as { name: string; description: string }[]).find((s) => s.name === style)
    : null;

  const dynamicVars = {
    IDEA_TITLE: ideaTitle,
    IDEA_DESCRIPTION: ideaDescription,
    INSTRUCTIONS: instructions || "None.",
  };
  const { systemPrompt, unresolvedVars } = resolvePrompt(prompts.postGenerationPrompt, brandVoiceData, styleInfo, dynamicVars);

  const messages = [
    { role: "system", content: systemPrompt },
    { role: "user", content: buildUserMessage(unresolvedVars) },
  ];

  const raw = await callOpenRouter(messages, postSchema, prompts.postGenerationModel || "openai/gpt-4o-mini", "post_generation");
  return JSON.parse(raw);
}

export async function regeneratePost(
  currentCaption: string,
  ideaTitle: string,
  instructions: string,
  style: string,
  brandVoiceData: BrandVoice,
  prompts: PromptTemplates
): Promise<{
  caption: string;
  artworkOptions: { heading: string; subtitle: string }[];
}> {
  const styleInfo = style
    ? (brandVoiceData.postStyles as { name: string; description: string }[]).find((s) => s.name === style)
    : null;

  const dynamicVars = {
    CURRENT_DRAFT: currentCaption,
    IDEA_TITLE: ideaTitle,
    INSTRUCTIONS: instructions || "None.",
  };
  const { systemPrompt, unresolvedVars } = resolvePrompt(prompts.postRegenerationPrompt, brandVoiceData, styleInfo, dynamicVars);

  const messages = [
    { role: "system", content: systemPrompt },
    { role: "user", content: buildUserMessage(unresolvedVars) },
  ];

  const raw = await callOpenRouter(messages, postSchema, prompts.postRegenerationModel || "openai/gpt-4o-mini", "post_regeneration");
  return JSON.parse(raw);
}

export async function editPost(
  currentCaption: string,
  ideaTitle: string,
  editInstructions: string,
  style: string,
  brandVoiceData: BrandVoice,
  prompts: PromptTemplates
): Promise<{
  caption: string;
  artworkOptions: { heading: string; subtitle: string }[];
}> {
  const styleInfo = style
    ? (brandVoiceData.postStyles as { name: string; description: string }[]).find((s) => s.name === style)
    : null;

  const editPrompt = prompts.editDraftPrompt || prompts.postRegenerationPrompt;
  const dynamicVars = {
    CURRENT_DRAFT: currentCaption,
    IDEA_TITLE: ideaTitle,
    EDIT_INSTRUCTIONS: editInstructions,
  };
  const { systemPrompt, unresolvedVars } = resolvePrompt(editPrompt, brandVoiceData, styleInfo, dynamicVars);

  const messages = [
    { role: "system", content: systemPrompt },
    { role: "user", content: buildUserMessage(unresolvedVars) },
  ];

  console.log("[editPost] System prompt length:", systemPrompt.length, "| User message:", buildUserMessage(unresolvedVars).substring(0, 200));
  const raw = await callOpenRouter(messages, postSchema, prompts.editDraftModel || prompts.postRegenerationModel || "openai/gpt-4o-mini", "edit_draft");
  console.log("[editPost] LLM response length:", raw.length, "| First 200 chars:", raw.substring(0, 200));
  return JSON.parse(raw);
}

export async function generateCarouselSlides(
  caption: string,
  ideaTitle: string,
  style: string,
  brandVoiceData: BrandVoice,
  prompts: PromptTemplates
): Promise<{ heading: string; body: string }[]> {
  const styleInfo = style
    ? (brandVoiceData.postStyles as { name: string; description: string }[]).find((s) => s.name === style)
    : null;

  const systemPrompt = `You are a LinkedIn carousel content creator. Generate slide text for a LinkedIn carousel post.

${buildBrandContext(brandVoiceData)}

${styleInfo ? `POST TYPE: ${styleInfo.name}\n${styleInfo.description}` : ""}

The carousel should break down the post's key message into 5-10 individual slides, each with a punchy heading and a short body (1-3 sentences).

Slide 1 should be a strong hook/title slide.
The last slide should be a CTA or summary.
Each slide should be concise enough to fit on a single carousel card.

POST CAPTION:
${caption}

IDEA TITLE: ${ideaTitle}

Return a JSON object with a "slides" array of objects, each with "heading" and "body".`;

  const messages = [
    { role: "system", content: systemPrompt },
    { role: "user", content: "Generate the carousel slide text based on the post above." },
  ];

  const model = prompts.postGenerationModel || "openai/gpt-4o-mini";
  const raw = await callOpenRouter(messages, carouselSchema, model, "carousel_generation");
  const parsed = JSON.parse(raw);
  return parsed.slides || [];
}

export async function testLLMConnection(): Promise<{ success: boolean; message: string }> {
  try {
    const messages = [
      { role: "user", content: "Reply with a short json object: {\"status\": \"connected\"}" },
    ];
    const testSchema = {
      type: "json_schema",
      json_schema: {
        name: "test_connection",
        strict: true,
        schema: {
          type: "object",
          properties: {
            status: { type: "string", description: "Connection status" },
          },
          required: ["status"],
          additionalProperties: false,
        },
      },
    };
    const raw = await callOpenRouter(messages, testSchema, "openai/gpt-4o-mini", "test_connection");
    JSON.parse(raw);
    return { success: true, message: "OpenRouter connection successful." };
  } catch (err: any) {
    return { success: false, message: err.message || "Connection failed." };
  }
}
