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
  jsonMode = true,
  model = "openai/gpt-4o-mini",
  requestType = "unknown"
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

  if (jsonMode) {
    body.response_format = { type: "json_object" };
  }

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

  const promptTokens = data.usage?.prompt_tokens || 0;
  const completionTokens = data.usage?.completion_tokens || 0;
  const totalTokens = data.usage?.total_tokens || 0;

  const userMessage = messages.find(m => m.role === "user")?.content || "";
  const promptPreview = userMessage.length > 2000 ? userMessage.substring(0, 2000) + "..." : userMessage;
  const responsePreview = content.length > 2000 ? content.substring(0, 2000) + "..." : content;

  try {
    await storage.createLlmLog({
      requestType,
      model,
      promptMessage: promptPreview,
      responseMessage: responsePreview,
      promptTokens,
      completionTokens,
      totalTokens,
      cost: data.usage?.cost || 0,
      durationMs,
    });
  } catch (logErr) {
    console.error("Failed to log LLM request:", logErr);
  }

  return content;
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
  if (bv.hashtagRules) parts.push(`Hashtag rules: ${bv.hashtagRules}`);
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
  parts.push("Respond in json format.");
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

  const raw = await callOpenRouter(messages, true, prompts.ideaExtractionModel || "openai/gpt-4o-mini", "idea_extraction");
  const parsed = JSON.parse(raw);
  return parsed.ideas || [];
}

export async function generatePost(
  ideaTitle: string,
  ideaDescription: string,
  instructions: string,
  style: string,
  brandVoiceData: BrandVoice,
  prompts: PromptTemplates
): Promise<{
  caption: string;
  hashtags: string[];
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

  const raw = await callOpenRouter(messages, true, prompts.postGenerationModel || "openai/gpt-4o-mini", "post_generation");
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
  hashtags: string[];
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

  const raw = await callOpenRouter(messages, true, prompts.postRegenerationModel || "openai/gpt-4o-mini", "post_regeneration");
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
  hashtags: string[];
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
  const raw = await callOpenRouter(messages, true, prompts.editDraftModel || prompts.postRegenerationModel || "openai/gpt-4o-mini", "edit_draft");
  console.log("[editPost] LLM response length:", raw.length, "| First 200 chars:", raw.substring(0, 200));
  return JSON.parse(raw);
}

export async function testLLMConnection(): Promise<{ success: boolean; message: string }> {
  try {
    const messages = [
      { role: "user", content: "Reply with a short json object: {\"status\": \"connected\"}" },
    ];
    const raw = await callOpenRouter(messages, true, "openai/gpt-4o-mini", "test_connection");
    JSON.parse(raw);
    return { success: true, message: "OpenRouter connection successful." };
  } catch (err: any) {
    return { success: false, message: err.message || "Connection failed." };
  }
}
