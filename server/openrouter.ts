import type { BrandVoice } from "@shared/schema";

const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions";

async function callOpenRouter(messages: { role: string; content: string }[], jsonMode = true): Promise<string> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new Error("OPENROUTER_API_KEY is not set");
  }

  const body: Record<string, unknown> = {
    model: "openai/gpt-4o-mini",
    messages,
    temperature: 0.7,
    max_tokens: 4000,
  };

  if (jsonMode) {
    body.response_format = { type: "json_object" };
  }

  const res = await fetch(OPENROUTER_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`OpenRouter API error (${res.status}): ${errText}`);
  }

  const data = await res.json() as { choices: { message: { content: string } }[] };
  return data.choices[0].message.content;
}

function buildBrandContext(bv: BrandVoice): string {
  return `
BRAND VOICE GUIDELINES:
Mission: ${bv.mission}
Audience: ${bv.audience}
Tone: ${(bv.tone as string[]).join(", ")}
Do: ${(bv.doRules as string[]).join("; ")}
Don't: ${(bv.dontRules as string[]).join("; ")}
Banned phrases: ${(bv.bannedPhrases as string[]).join(", ")}
CTA style: ${bv.ctaStyle}
Hashtag rules: ${bv.hashtagRules}

Example posts to emulate:
${(bv.examples as string[]).map((ex, i) => `--- Example ${i + 1} ---\n${ex}`).join("\n\n")}
`.trim();
}

export async function extractIdeas(
  transcript: string,
  notes: string,
  brandVoiceData: BrandVoice
): Promise<{ title: string; description: string }[]> {
  const brandContext = buildBrandContext(brandVoiceData);

  const messages = [
    {
      role: "system",
      content: `You are a LinkedIn content strategist. Extract post ideas from a monthly call transcript.

${brandContext}

Return a JSON object with an "ideas" array. Each idea should have "title" (short, catchy) and "description" (1-2 sentences explaining the angle).
Generate 8-12 ideas. Mix formats: contrarian take, short story, list post, tip post, behind-the-scenes, myth-busting.
All ideas must be relevant to the transcript and notes provided.`,
    },
    {
      role: "user",
      content: `TRANSCRIPT:\n${transcript}\n\nNOTES:\n${notes || "None provided."}`,
    },
  ];

  const raw = await callOpenRouter(messages);
  const parsed = JSON.parse(raw);
  return parsed.ideas || [];
}

export async function generatePost(
  ideaTitle: string,
  ideaDescription: string,
  instructions: string,
  style: string,
  brandVoiceData: BrandVoice
): Promise<{
  caption: string;
  hashtags: string[];
  artworkHeading: string;
  designerNotes: string[];
}> {
  const brandContext = buildBrandContext(brandVoiceData);

  const styleInfo = style
    ? (brandVoiceData.postStyles as { name: string; description: string }[]).find(
        (s) => s.name === style
      )
    : null;

  const messages = [
    {
      role: "system",
      content: `You are a LinkedIn ghostwriter. Write a post draft based on the idea provided.

${brandContext}

${styleInfo ? `POST STYLE: ${styleInfo.name}\n${styleInfo.description}` : ""}

Rules:
- LinkedIn-native formatting (short paras, whitespace)
- Never say "As an AI"
- Avoid jargon
- Keep within ~900-1,400 characters
- Max 8 hashtags
- End with a light CTA question where appropriate
- Style must be consistent with the example posts (mimic cadence + tone)

Return a JSON object with: "caption" (string), "hashtags" (array of strings with # prefix), "artworkHeading" (short text for image overlay), "designerNotes" (array of 2-3 design direction bullets).`,
    },
    {
      role: "user",
      content: `IDEA TITLE: ${ideaTitle}\nIDEA DESCRIPTION: ${ideaDescription}\n\nADDITIONAL INSTRUCTIONS: ${instructions || "None."}`,
    },
  ];

  const raw = await callOpenRouter(messages);
  return JSON.parse(raw);
}

export async function regeneratePost(
  currentCaption: string,
  ideaTitle: string,
  instructions: string,
  style: string,
  brandVoiceData: BrandVoice
): Promise<{
  caption: string;
  hashtags: string[];
  artworkHeading: string;
  designerNotes: string[];
}> {
  const brandContext = buildBrandContext(brandVoiceData);

  const styleInfo = style
    ? (brandVoiceData.postStyles as { name: string; description: string }[]).find(
        (s) => s.name === style
      )
    : null;

  const messages = [
    {
      role: "system",
      content: `You are a LinkedIn ghostwriter. Rewrite and improve the following post draft.

${brandContext}

${styleInfo ? `POST STYLE: ${styleInfo.name}\n${styleInfo.description}` : ""}

Goals: Improve clarity, reduce AI-ness, keep brand voice. Make it sound more human and authentic.

Return a JSON object with: "caption" (string), "hashtags" (array of strings with # prefix), "artworkHeading" (short text for image overlay), "designerNotes" (array of 2-3 design direction bullets).`,
    },
    {
      role: "user",
      content: `CURRENT DRAFT:\n${currentCaption}\n\nIDEA TITLE: ${ideaTitle}\n\nADDITIONAL INSTRUCTIONS: ${instructions || "None."}`,
    },
  ];

  const raw = await callOpenRouter(messages);
  return JSON.parse(raw);
}

export async function testLLMConnection(): Promise<{ success: boolean; message: string }> {
  try {
    const messages = [
      { role: "user", content: "Reply with exactly: {\"status\": \"connected\"}" },
    ];
    const raw = await callOpenRouter(messages);
    JSON.parse(raw);
    return { success: true, message: "OpenRouter connection successful." };
  } catch (err: any) {
    return { success: false, message: err.message || "Connection failed." };
  }
}
