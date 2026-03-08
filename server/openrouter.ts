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

function escapeControlCharsInStrings(json: string): string {
  let result = "";
  let inString = false;
  let i = 0;
  while (i < json.length) {
    const ch = json[i];
    const code = ch.charCodeAt(0);
    if (inString) {
      if (ch === "\\") {
        result += ch;
        i++;
        if (i < json.length) {
          result += json[i];
        }
      } else if (ch === '"') {
        result += ch;
        inString = false;
      } else if (code < 0x20) {
        switch (code) {
          case 0x09: result += "\\t"; break;
          case 0x0A: result += "\\n"; break;
          case 0x0D: result += "\\r"; break;
          default: result += " "; break;
        }
      } else {
        result += ch;
      }
    } else {
      if (ch === '"') {
        inString = true;
      }
      result += ch;
    }
    i++;
  }
  return result;
}

function sanitizeJsonString(raw: string): string {
  let cleaned = raw.trim();
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fenceMatch) {
    cleaned = fenceMatch[1].trim();
  }
  try {
    JSON.parse(cleaned);
    return cleaned;
  } catch {
    cleaned = escapeControlCharsInStrings(cleaned);
    return cleaned;
  }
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

    const sanitized = sanitizeJsonString(content);
    try {
      JSON.parse(sanitized);
      return sanitized;
    } catch {
      console.warn(`LLM returned non-JSON response (attempt ${attempt + 1}/${maxRetries + 1}): ${content.substring(0, 100)}...`);
      if (attempt < maxRetries) {
        continue;
      }
    }
  }

  throw new Error(`LLM failed to return valid JSON after ${maxRetries + 1} attempts. Last response started with: "${lastContent.substring(0, 80)}..."`);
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
  const rules = buildStrictRules(bv);
  if (rules) sections.push(rules);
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
  return parts.join("\n\n");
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
  const parsed = JSON.parse(sanitizeJsonString(raw));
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
        artworkHeading: { type: "string", description: "A short heading for artwork" },
        designerNotes: {
          type: "array",
          items: { type: "string" },
          description: "Notes for the designer",
        },
      },
      required: ["caption", "artworkHeading", "designerNotes"],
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
  artworkHeading: string;
  designerNotes: string[];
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
  return JSON.parse(sanitizeJsonString(raw));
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
  artworkHeading: string;
  designerNotes: string[];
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
  return JSON.parse(sanitizeJsonString(raw));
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
  artworkHeading: string;
  designerNotes: string[];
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
  return JSON.parse(sanitizeJsonString(raw));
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
    JSON.parse(sanitizeJsonString(raw));
    return { success: true, message: "OpenRouter connection successful." };
  } catch (err: any) {
    return { success: false, message: err.message || "Connection failed." };
  }
}
