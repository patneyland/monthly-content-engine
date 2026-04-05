import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import {
  insertBrandVoiceSchema,
  insertMonthlyIntakeSchema,
  insertIdeaSchema,
  insertPostDraftSchema,
  insertIntegrationSettingsSchema,
  insertPromptTemplatesSchema,
} from "@shared/schema";
import { extractIdeas, generatePost, regeneratePost, editPost, generateCarouselSlides, testLLMConnection, buildBrandContext } from "./openrouter";
import { getOrganizations, getChannels, getTags, getMembers, createBufferPost } from "./buffer";
import { z } from "zod";

function formatCreatedAtMonth(date: Date): string {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  // ── Brands (list all) ──
  app.get("/api/brands", async (_req, res) => {
    const brands = await storage.getAllBrands();
    res.json(brands);
  });

  app.post("/api/brands", async (req, res) => {
    const parsed = insertBrandVoiceSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: parsed.error.message });
    const brand = await storage.createBrandVoice(parsed.data);
    res.json(brand);
  });

  // ── Brand Voice (single brand by id) ──
  app.get("/api/brand-voice/:id", async (req, res) => {
    const id = parseInt(req.params.id);
    const bv = await storage.getBrandVoice(id);
    if (!bv) return res.status(404).json({ message: "Brand not found" });
    res.json(bv);
  });

  app.put("/api/brand-voice/:id", async (req, res) => {
    const id = parseInt(req.params.id);
    const parsed = insertBrandVoiceSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: parsed.error.message });
    const bv = await storage.updateBrandVoice(id, parsed.data);
    res.json(bv);
  });

  app.delete("/api/brand-voice/:id", async (req, res) => {
    const id = parseInt(req.params.id);
    const brands = await storage.getAllBrands();
    if (brands.length <= 1) {
      return res.status(400).json({ message: "Cannot delete the last brand" });
    }
    await storage.deleteBrandVoice(id);
    res.json({ success: true });
  });

  app.get("/api/brand-context/:id", async (req, res) => {
    const id = parseInt(req.params.id);
    const bv = await storage.getBrandVoice(id);
    if (!bv) return res.status(404).json({ message: "Brand not found" });
    res.json({ context: buildBrandContext(bv) });
  });

  // ── Intakes (scoped by brand) ──
  app.get("/api/intakes", async (req, res) => {
    const brandId = parseInt(req.query.brandId as string);
    if (!brandId) return res.status(400).json({ message: "brandId query param required" });
    const intakes = await storage.getIntakes(brandId);
    res.json(intakes);
  });

  app.post("/api/intakes", async (req, res) => {
    const parsed = insertMonthlyIntakeSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: parsed.error.message });
    const intake = await storage.createIntake(parsed.data);
    res.json(intake);
  });

  // ── Ideas (scoped by brand) ──
  app.get("/api/ideas", async (req, res) => {
    const brandId = parseInt(req.query.brandId as string);
    if (!brandId) return res.status(400).json({ message: "brandId query param required" });
    const allIdeas = await storage.getIdeasByBrand(brandId);
    const intakes = await storage.getIntakes(brandId);
    const intakeMap = new Map(intakes.map(i => {
      const month = i.targetMonth || formatCreatedAtMonth(i.createdAt);
      return [i.id, month];
    }));
    const enriched = allIdeas.map(idea => ({
      ...idea,
      targetMonth: intakeMap.get(idea.monthlyIntakeId) || formatCreatedAtMonth(idea.createdAt),
    }));
    res.json(enriched);
  });

  app.get("/api/ideas/by-intake/:intakeId", async (req, res) => {
    const intakeId = parseInt(req.params.intakeId);
    const ideaList = await storage.getIdeasByIntake(intakeId);
    res.json(ideaList);
  });

  app.patch("/api/ideas/bulk", async (req, res) => {
    const { ids, included } = req.body as { ids: number[]; included: boolean };
    if (!Array.isArray(ids)) return res.status(400).json({ message: "ids must be an array" });
    const results = await Promise.all(ids.map(id => storage.updateIdea(id, { included })));
    res.json(results);
  });

  app.patch("/api/ideas/:id", async (req, res) => {
    const id = parseInt(req.params.id);
    const updated = await storage.updateIdea(id, req.body);
    res.json(updated);
  });

  app.delete("/api/ideas/:id", async (req, res) => {
    const id = parseInt(req.params.id);
    await storage.deleteIdea(id);
    res.json({ success: true });
  });

  app.post("/api/ideas", async (req, res) => {
    const parsed = insertIdeaSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: parsed.error.message });
    const idea = await storage.createIdea(parsed.data);
    res.json(idea);
  });

  app.post("/api/ideas/manual", async (req, res) => {
    try {
      const { title, description, brandVoiceId, postStyle, targetMonth } = req.body;
      if (!title || !brandVoiceId) return res.status(400).json({ message: "title and brandVoiceId are required" });
      const now = new Date();
      const month = targetMonth || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
      const intakes = await storage.getIntakes(brandVoiceId);
      let intake = intakes.find(i => i.targetMonth === month);
      if (!intake) {
        intake = await storage.createIntake({ brandVoiceId, targetMonth: month, transcriptText: "(manual ideas)", notes: "" });
      }
      const idea = await storage.createIdea({
        monthlyIntakeId: intake.id,
        title,
        description: description || "",
        included: true,
        postStyle: postStyle || null,
      });
      res.json({ ...idea, targetMonth: month });
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  });

  // ── Extract Ideas (LLM) ──
  app.post("/api/extract-ideas", async (req, res) => {
    try {
      const { transcriptText, notes, brandVoiceId, targetMonth } = req.body;
      if (!transcriptText) return res.status(400).json({ message: "Transcript text is required" });
      if (!brandVoiceId) return res.status(400).json({ message: "brandVoiceId is required" });
      const now = new Date();
      const month = targetMonth || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

      const intake = await storage.createIntake({ transcriptText, notes: notes || "", brandVoiceId, targetMonth: month });
      const bv = await storage.getBrandVoice(brandVoiceId);
      if (!bv) return res.status(404).json({ message: "Brand not found" });
      const prompts = await storage.getPromptTemplates();
      const extracted = await extractIdeas(transcriptText, notes || "", bv, prompts);

      const ideaRecords = await storage.createIdeas(
        extracted.map((idea) => ({
          monthlyIntakeId: intake.id,
          title: idea.title,
          description: idea.description,
          included: true,
        }))
      );

      res.json({ intake, ideas: ideaRecords });
    } catch (err: any) {
      console.error("Extract ideas error:", err);
      const isJsonError = err instanceof SyntaxError || (err.message && err.message.includes("valid JSON"));
      const userMessage = isJsonError
        ? "The AI returned an invalid response. Please try again."
        : err.message || "Failed to extract ideas";
      res.status(500).json({ message: userMessage });
    }
  });

  // ── Generate Posts (LLM) ──
  app.post("/api/generate-posts", async (req, res) => {
    try {
      const { ideaIds, brandVoiceId } = req.body as { ideaIds: number[]; brandVoiceId: number };
      if (!ideaIds || ideaIds.length === 0) return res.status(400).json({ message: "No idea IDs provided" });
      if (!brandVoiceId) return res.status(400).json({ message: "brandVoiceId is required" });

      const bv = await storage.getBrandVoice(brandVoiceId);
      if (!bv) return res.status(404).json({ message: "Brand not found" });
      const prompts = await storage.getPromptTemplates();
      const results: any[] = [];

      for (const ideaId of ideaIds) {
        const allIdeas = await storage.getIdeasByBrand(brandVoiceId);
        const idea = allIdeas.find((i) => i.id === ideaId);
        if (!idea) continue;

        const generated = await generatePost(idea.title, idea.description, "", idea.postStyle || "", bv, prompts);

        const draft = await storage.createPostDraft({
          ideaId: idea.id,
          title: idea.title,
          caption: generated.caption,
          instructions: idea.description,
          artworkOptions: generated.artworkOptions,
          status: "DRAFT",
          style: idea.postStyle || "",
        });

        results.push(draft);
      }

      res.json(results);
    } catch (err: any) {
      console.error("Generate posts error:", err);
      const isJsonError = err instanceof SyntaxError || (err.message && err.message.includes("valid JSON"));
      const userMessage = isJsonError
        ? "The AI returned an invalid response. Please try again."
        : err.message || "Failed to generate posts";
      res.status(500).json({ message: userMessage });
    }
  });

  // ── Post Drafts (scoped by brand) ──
  app.get("/api/posts", async (req, res) => {
    const brandId = parseInt(req.query.brandId as string);
    if (!brandId) return res.status(400).json({ message: "brandId query param required" });
    const drafts = await storage.getPostDraftsByBrand(brandId);
    const allIdeas = await storage.getIdeasByBrand(brandId);
    const intakes = await storage.getIntakes(brandId);
    const intakeMap = new Map(intakes.map(i => {
      const month = i.targetMonth || formatCreatedAtMonth(i.createdAt);
      return [i.id, month];
    }));
    const ideaMonthMap = new Map(allIdeas.map(i => [i.id, intakeMap.get(i.monthlyIntakeId) || formatCreatedAtMonth(i.createdAt)]));
    const enriched = drafts.map(draft => ({
      ...draft,
      targetMonth: ideaMonthMap.get(draft.ideaId) || "",
    }));
    res.json(enriched);
  });

  app.get("/api/posts/:id", async (req, res) => {
    const id = parseInt(req.params.id);
    const draft = await storage.getPostDraft(id);
    if (!draft) return res.status(404).json({ message: "Post not found" });
    res.json(draft);
  });

  app.patch("/api/posts/:id", async (req, res) => {
    const id = parseInt(req.params.id);
    const updated = await storage.updatePostDraft(id, req.body);
    res.json(updated);
  });

  // ── Regenerate Post (LLM) ──
  app.post("/api/posts/:id/regenerate", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const { brandVoiceId } = req.body;
      const draft = await storage.getPostDraft(id);
      if (!draft) return res.status(404).json({ message: "Post not found" });

      const bv = brandVoiceId ? await storage.getBrandVoice(brandVoiceId) : (await storage.getAllBrands())[0];
      if (!bv) return res.status(404).json({ message: "Brand not found" });
      const prompts = await storage.getPromptTemplates();
      const idea = await storage.getIdea(draft.ideaId);
      const ideaDescription = idea?.description || "";
      const generated = await generatePost(
        draft.title,
        ideaDescription,
        draft.instructions,
        draft.style,
        bv,
        prompts
      );

      const updated = await storage.updatePostDraft(id, {
        caption: generated.caption,
        artworkOptions: generated.artworkOptions,
        carouselSlides: [],
        status: "DRAFT",
      });

      res.json(updated);
    } catch (err: any) {
      console.error("Regenerate error:", err);
      const isJsonError = err instanceof SyntaxError || (err.message && err.message.includes("valid JSON"));
      const userMessage = isJsonError
        ? "The AI returned an invalid response. Please try again."
        : err.message || "Failed to regenerate";
      res.status(500).json({ message: userMessage });
    }
  });

  // ── Edit Draft (LLM) ──
  app.post("/api/posts/:id/edit-draft", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const { brandVoiceId, editInstructions } = req.body;
      if (!editInstructions || !editInstructions.trim()) {
        return res.status(400).json({ message: "Edit instructions are required" });
      }
      const draft = await storage.getPostDraft(id);
      if (!draft) return res.status(404).json({ message: "Post not found" });

      const bv = brandVoiceId ? await storage.getBrandVoice(brandVoiceId) : (await storage.getAllBrands())[0];
      if (!bv) return res.status(404).json({ message: "Brand not found" });
      const prompts = await storage.getPromptTemplates();
      const generated = await editPost(
        draft.caption,
        draft.title,
        editInstructions,
        draft.style,
        bv,
        prompts
      );

      const updated = await storage.updatePostDraft(id, {
        caption: generated.caption,
        artworkOptions: generated.artworkOptions,
        carouselSlides: [],
        status: "DRAFT",
      });

      res.json(updated);
    } catch (err: any) {
      console.error("Edit draft error:", err);
      const isJsonError = err instanceof SyntaxError || (err.message && err.message.includes("valid JSON"));
      const userMessage = isJsonError
        ? "The AI returned an invalid response. Please try again."
        : err.message || "Failed to edit draft";
      res.status(500).json({ message: userMessage });
    }
  });

  // ── Generate Carousel Slides (LLM) ──
  app.post("/api/posts/:id/carousel", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const { brandVoiceId } = req.body;
      const draft = await storage.getPostDraft(id);
      if (!draft) return res.status(404).json({ message: "Post not found" });
      if (!draft.caption) return res.status(400).json({ message: "Caption is required to generate carousel slides" });

      const bv = brandVoiceId ? await storage.getBrandVoice(brandVoiceId) : (await storage.getAllBrands())[0];
      if (!bv) return res.status(404).json({ message: "Brand not found" });
      const prompts = await storage.getPromptTemplates();
      const slides = await generateCarouselSlides(
        draft.caption,
        draft.title,
        draft.style,
        bv,
        prompts
      );

      const updated = await storage.updatePostDraft(id, { carouselSlides: slides });
      res.json(updated);
    } catch (err: any) {
      console.error("Carousel generation error:", err);
      const isJsonError = err instanceof SyntaxError || (err.message && err.message.includes("valid JSON"));
      const userMessage = isJsonError
        ? "The AI returned an invalid response. Please try again."
        : err.message || "Failed to generate carousel slides";
      res.status(500).json({ message: userMessage });
    }
  });

  // ── Clear Ideas / Drafts ──
  app.delete("/api/ideas/clear", async (req, res) => {
    const brandId = parseInt(req.query.brandId as string);
    if (!brandId) return res.status(400).json({ message: "brandId query param required" });
    const count = await storage.clearIdeasByBrand(brandId);
    res.json({ success: true, cleared: count });
  });

  app.delete("/api/posts/clear", async (req, res) => {
    const brandId = parseInt(req.query.brandId as string);
    if (!brandId) return res.status(400).json({ message: "brandId query param required" });
    const count = await storage.clearDraftsByBrand(brandId);
    res.json({ success: true, cleared: count });
  });

  app.delete("/api/posts/:id", async (req, res) => {
    const id = parseInt(req.params.id);
    if (isNaN(id)) return res.status(400).json({ message: "Invalid post ID" });
    const post = await storage.getPostDraft(id);
    if (!post) return res.status(404).json({ message: "Post draft not found" });
    await storage.deletePostDraft(id);
    res.json({ success: true });
  });

  // ── Integration Settings ──
  app.get("/api/settings", async (_req, res) => {
    const settings = await storage.getIntegrationSettings();
    res.json(settings);
  });

  app.put("/api/settings", async (req, res) => {
    const parsed = insertIntegrationSettingsSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: parsed.error.message });
    const settings = await storage.upsertIntegrationSettings(parsed.data);
    res.json(settings);
  });

  // ── Buffer API ──
  app.get("/api/buffer/organizations", async (_req, res) => {
    try {
      const settings = await storage.getIntegrationSettings();
      if (!settings.bufferAccessToken) {
        return res.status(400).json({ message: "Buffer access token not configured. Add it in Settings." });
      }
      const orgs = await getOrganizations(settings.bufferAccessToken);
      res.json(orgs);
    } catch (err: any) {
      res.status(500).json({ message: err.message || "Failed to fetch Buffer organizations" });
    }
  });

  app.get("/api/buffer/channels/:orgId", async (req, res) => {
    try {
      const settings = await storage.getIntegrationSettings();
      if (!settings.bufferAccessToken) {
        return res.status(400).json({ message: "Buffer access token not configured. Add it in Settings." });
      }
      const channels = await getChannels(settings.bufferAccessToken, req.params.orgId);
      res.json(channels);
    } catch (err: any) {
      res.status(500).json({ message: err.message || "Failed to fetch Buffer channels" });
    }
  });

  app.get("/api/buffer/tags", async (_req, res) => {
    try {
      const settings = await storage.getIntegrationSettings();
      if (!settings.bufferAccessToken) {
        return res.status(400).json({ message: "Buffer access token not configured. Add it in Settings." });
      }
      if (!settings.bufferOrganizationId) {
        return res.status(400).json({ message: "Buffer organization not configured. Set it in Settings." });
      }
      const tags = await getTags(settings.bufferAccessToken, settings.bufferOrganizationId);
      res.json(tags);
    } catch (err: any) {
      res.status(500).json({ message: err.message || "Failed to fetch Buffer tags" });
    }
  });

  app.get("/api/buffer/members", async (_req, res) => {
    try {
      const settings = await storage.getIntegrationSettings();
      if (!settings.bufferAccessToken) {
        return res.status(400).json({ message: "Buffer access token not configured. Add it in Settings." });
      }
      if (!settings.bufferOrganizationId) {
        return res.status(400).json({ message: "Buffer organization not configured. Set it in Settings." });
      }
      const members = await getMembers(settings.bufferAccessToken, settings.bufferOrganizationId);
      res.json(members);
    } catch (err: any) {
      res.status(500).json({ message: err.message || "Failed to fetch Buffer members" });
    }
  });

  app.post("/api/buffer/publish/:postId", async (req, res) => {
    try {
      const postId = parseInt(req.params.postId);
      const { tagIds, assignedToId } = req.body || {};
      const draft = await storage.getPostDraft(postId);
      if (!draft) return res.status(404).json({ message: "Post not found" });
      if (!draft.caption.trim()) return res.status(400).json({ message: "Post has no caption to publish" });

      const settings = await storage.getIntegrationSettings();
      if (!settings.bufferAccessToken) {
        return res.status(400).json({ message: "Buffer access token not configured. Add it in Settings." });
      }

      const idea = await storage.getIdea(draft.ideaId);
      if (!idea) return res.status(404).json({ message: "Idea not found for this post" });
      const intake = await storage.getIntake(idea.monthlyIntakeId);
      if (!intake) return res.status(404).json({ message: "Intake not found for this post" });
      const bv = await storage.getBrandVoice(intake.brandVoiceId);
      if (!bv) return res.status(404).json({ message: "Brand not found for this post" });

      const channelId = bv.bufferChannelId || "";
      if (!channelId) {
        return res.status(400).json({ message: "No Buffer channel configured for this brand. Set it on the Brand Voice page." });
      }

      const options: { tagIds?: string[]; assignedToId?: string } = {};
      if (Array.isArray(tagIds) && tagIds.length > 0) {
        options.tagIds = tagIds;
      }
      if (assignedToId && typeof assignedToId === "string") {
        options.assignedToId = assignedToId;
      }

      const result = await createBufferPost(settings.bufferAccessToken, channelId, draft.caption, options);
      await storage.updatePostDraft(postId, { status: "SENT" });
      res.json({ success: true, bufferPostId: result.id });
    } catch (err: any) {
      res.status(500).json({ message: err.message || "Failed to publish to Buffer" });
    }
  });

  // ── Test LLM ──
  app.post("/api/test-llm", async (_req, res) => {
    const result = await testLLMConnection();
    res.json(result);
  });

  // ── Prompt Templates ──
  app.get("/api/prompts", async (_req, res) => {
    const prompts = await storage.getPromptTemplates();
    res.json(prompts);
  });

  app.put("/api/prompts", async (req, res) => {
    const parsed = insertPromptTemplatesSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: parsed.error.message });
    const prompts = await storage.upsertPromptTemplates(parsed.data);
    res.json(prompts);
  });

  app.post("/api/prompts/reset", async (_req, res) => {
    const prompts = await storage.upsertPromptTemplates({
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
- End with a light CTA question where appropriate
- Style must be consistent with the example posts (mimic cadence + tone)

Return a JSON object with: "caption" (string), "artworkOptions" (array of 5-10 objects, each with "heading" (short punchy H1) and "subtitle" (brief tagline)).`,
      postRegenerationPrompt: `You are a LinkedIn ghostwriter. Rewrite and improve the following post draft.

{{BRAND_CONTEXT}}

{{POST_STYLE}}

CURRENT DRAFT:
{{CURRENT_DRAFT}}

IDEA TITLE: {{IDEA_TITLE}}

ADDITIONAL INSTRUCTIONS: {{INSTRUCTIONS}}

Goals: Improve clarity, reduce AI-ness, keep brand voice. Make it sound more human and authentic.

Return a JSON object with: "caption" (string), "artworkOptions" (array of 5-10 objects, each with "heading" (short punchy H1) and "subtitle" (brief tagline)).`,
      editDraftPrompt: `You are a LinkedIn ghostwriter. Edit the following post draft according to the user's instructions.

{{BRAND_CONTEXT}}

{{POST_STYLE}}

CURRENT DRAFT:
{{CURRENT_DRAFT}}

IDEA TITLE: {{IDEA_TITLE}}

The user wants to make the following changes:
{{EDIT_INSTRUCTIONS}}

Goals: Apply the user's requested changes while maintaining brand voice and quality. Keep the overall structure unless the user asks to change it.

Return a JSON object with: "caption" (string), "artworkOptions" (array of 5-10 objects, each with "heading" (short punchy H1) and "subtitle" (brief tagline)).`,
    });
    res.json(prompts);
  });

  // ── OpenRouter Models ──
  let cachedModels: { data: any[]; fetchedAt: number } | null = null;
  const MODEL_CACHE_TTL = 1000 * 60 * 60;

  app.get("/api/models", async (_req, res) => {
    try {
      if (cachedModels && Date.now() - cachedModels.fetchedAt < MODEL_CACHE_TTL) {
        return res.json(cachedModels.data);
      }
      const response = await fetch("https://openrouter.ai/api/v1/models");
      if (!response.ok) throw new Error(`OpenRouter API error: ${response.status}`);
      const json = await response.json() as { data: any[] };
      const topProviders = ["openai", "anthropic", "google", "meta-llama", "deepseek", "mistralai", "x-ai", "cohere", "qwen"];
      const excludePatterns = [
        /audio/, /vision/, /-vl-/, /vl-/, /image/, /search/, /thinking/, /codex/,
        /:exacto/, /:free/, /:extended/,
        /deep-research/, /guard/, /embed/, /safeguard/,
        /instruct/, /preview/, /beta/,
        /coder/, /codestral/, /devstral/, /voxtral/, /pixtral/, /grok-code/,
        /distill/, /terminus/, /speciale/, /-exp$/,
        /gemma/, /mixtral/, /qwq/,
        /\d{4}-\d{2}-\d{2}/,
        /-\d{4}$/,
        /gpt-3\.5/, /gpt-4-0314/, /gpt-oss/,
        /command-r[^+]/, /command-r7b/,
      ];
      const models = json.data
        .filter((m: any) => {
          const provider = m.id.split("/")[0];
          return topProviders.includes(provider);
        })
        .filter((m: any) => {
          const params: string[] = m.supported_parameters || [];
          return params.includes("response_format") || params.includes("structured_outputs");
        })
        .filter((m: any) => !excludePatterns.some((p) => p.test(m.id)))
        .map((m: any) => ({ id: m.id, name: m.name }))
        .sort((a: any, b: any) => a.name.localeCompare(b.name));
      cachedModels = { data: models, fetchedAt: Date.now() };
      res.json(models);
    } catch (err: any) {
      res.status(500).json({ message: err.message || "Failed to fetch models" });
    }
  });

  // ── LLM Request Logs ──
  app.get("/api/llm-logs", async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 50;
      const offset = parseInt(req.query.offset as string) || 0;
      const result = await storage.getLlmLogs(limit, offset);
      res.json(result);
    } catch (err: any) {
      res.status(500).json({ message: err.message || "Failed to fetch logs" });
    }
  });

  app.get("/api/llm-logs/download", async (_req, res) => {
    try {
      const { logs } = await storage.getLlmLogs(10000, 0);
      const headers = ["Timestamp", "Request Type", "Model", "Prompt Message", "Response Message", "Prompt Tokens", "Completion Tokens", "Total Tokens", "Cost", "Duration (ms)"];
      const csvRows = [headers.join(",")];
      for (const log of logs) {
        const row = [
          new Date(log.createdAt).toISOString(),
          log.requestType,
          log.model,
          `"${(log.promptMessage || "").replace(/"/g, '""').replace(/\n/g, " ")}"`,
          `"${(log.responseMessage || "").replace(/"/g, '""').replace(/\n/g, " ")}"`,
          log.promptTokens,
          log.completionTokens,
          log.totalTokens,
          log.cost,
          log.durationMs,
        ];
        csvRows.push(row.join(","));
      }
      res.setHeader("Content-Type", "text/csv");
      res.setHeader("Content-Disposition", "attachment; filename=llm-request-logs.csv");
      res.send(csvRows.join("\n"));
    } catch (err: any) {
      res.status(500).json({ message: err.message || "Failed to download logs" });
    }
  });

  app.delete("/api/llm-logs", async (_req, res) => {
    try {
      await storage.clearLlmLogs();
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ message: err.message || "Failed to clear logs" });
    }
  });

  return httpServer;
}
