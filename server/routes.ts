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
import { extractIdeas, generatePost, regeneratePost, testLLMConnection } from "./openrouter";
import { z } from "zod";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  // ── Brand Voice ──
  app.get("/api/brand-voice", async (_req, res) => {
    const bv = await storage.getBrandVoice();
    res.json(bv);
  });

  app.put("/api/brand-voice", async (req, res) => {
    const parsed = insertBrandVoiceSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: parsed.error.message });
    const bv = await storage.upsertBrandVoice(parsed.data);
    res.json(bv);
  });

  // ── Intakes ──
  app.get("/api/intakes", async (_req, res) => {
    const intakes = await storage.getIntakes();
    res.json(intakes);
  });

  app.post("/api/intakes", async (req, res) => {
    const parsed = insertMonthlyIntakeSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: parsed.error.message });
    const intake = await storage.createIntake(parsed.data);
    res.json(intake);
  });

  // ── Ideas ──
  app.get("/api/ideas", async (_req, res) => {
    const allIdeas = await storage.getAllIdeas();
    res.json(allIdeas);
  });

  app.get("/api/ideas/by-intake/:intakeId", async (req, res) => {
    const intakeId = parseInt(req.params.intakeId);
    const ideaList = await storage.getIdeasByIntake(intakeId);
    res.json(ideaList);
  });

  app.patch("/api/ideas/:id", async (req, res) => {
    const id = parseInt(req.params.id);
    const updated = await storage.updateIdea(id, req.body);
    res.json(updated);
  });

  app.post("/api/ideas", async (req, res) => {
    const parsed = insertIdeaSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: parsed.error.message });
    const idea = await storage.createIdea(parsed.data);
    res.json(idea);
  });

  // ── Extract Ideas (LLM) ──
  app.post("/api/extract-ideas", async (req, res) => {
    try {
      const { transcriptText, notes } = req.body;
      if (!transcriptText) return res.status(400).json({ message: "Transcript text is required" });

      const intake = await storage.createIntake({ transcriptText, notes: notes || "" });
      const bv = await storage.getBrandVoice();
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
      res.status(500).json({ message: err.message || "Failed to extract ideas" });
    }
  });

  // ── Generate Posts (LLM) ──
  app.post("/api/generate-posts", async (req, res) => {
    try {
      const { ideaIds } = req.body as { ideaIds: number[] };
      if (!ideaIds || ideaIds.length === 0) return res.status(400).json({ message: "No idea IDs provided" });

      const bv = await storage.getBrandVoice();
      const prompts = await storage.getPromptTemplates();
      const results: any[] = [];

      for (const ideaId of ideaIds) {
        const allIdeas = await storage.getAllIdeas();
        const idea = allIdeas.find((i) => i.id === ideaId);
        if (!idea) continue;

        const generated = await generatePost(idea.title, idea.description, "", "", bv, prompts);

        const draft = await storage.createPostDraft({
          ideaId: idea.id,
          title: idea.title,
          caption: generated.caption,
          instructions: idea.description,
          hashtags: generated.hashtags,
          artworkHeading: generated.artworkHeading,
          designerNotes: generated.designerNotes,
          status: "DRAFT",
          style: "",
        });

        results.push(draft);
      }

      res.json(results);
    } catch (err: any) {
      console.error("Generate posts error:", err);
      res.status(500).json({ message: err.message || "Failed to generate posts" });
    }
  });

  // ── Post Drafts ──
  app.get("/api/posts", async (_req, res) => {
    const drafts = await storage.getPostDrafts();
    res.json(drafts);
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
      const draft = await storage.getPostDraft(id);
      if (!draft) return res.status(404).json({ message: "Post not found" });

      const bv = await storage.getBrandVoice();
      const prompts = await storage.getPromptTemplates();
      const generated = await regeneratePost(
        draft.caption,
        draft.title,
        draft.instructions,
        draft.style,
        bv,
        prompts
      );

      const updated = await storage.updatePostDraft(id, {
        caption: generated.caption,
        hashtags: generated.hashtags,
        artworkHeading: generated.artworkHeading,
        designerNotes: generated.designerNotes,
        status: "DRAFT",
      });

      res.json(updated);
    } catch (err: any) {
      console.error("Regenerate error:", err);
      res.status(500).json({ message: err.message || "Failed to regenerate" });
    }
  });

  // ── Send to Loomly ──
  app.post("/api/posts/:id/send-to-loomly", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const draft = await storage.getPostDraft(id);
      if (!draft) return res.status(404).json({ message: "Post not found" });
      if (!draft.caption) return res.status(400).json({ message: "Caption cannot be empty" });

      const settings = await storage.getIntegrationSettings();

      if (settings.mode === "ZAPIER") {
        if (!settings.zapierWebhookUrl) {
          return res.status(400).json({ message: "Zapier Webhook URL is not configured. Go to Settings to set it up." });
        }

        const payload = {
          caption: draft.caption,
          hashtags: draft.hashtags,
          artworkHeading: draft.artworkHeading,
          designerNotes: draft.designerNotes,
          source: "Monthly Content Engine",
          ideaTitle: draft.title,
          style: draft.style,
        };

        const zapRes = await fetch(settings.zapierWebhookUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        if (!zapRes.ok) {
          const errText = await zapRes.text();
          return res.status(502).json({ message: `Zapier webhook failed: ${errText}` });
        }

        const updated = await storage.updatePostDraft(id, { status: "SENT" });
        return res.json(updated);
      } else {
        if (!settings.loomlyBaseUrl || !settings.loomlyToken) {
          return res.status(400).json({ message: "Loomly API credentials are not configured. Go to Settings to set them up." });
        }

        const loomlyRes = await fetch(`${settings.loomlyBaseUrl}/posts`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${settings.loomlyToken}`,
          },
          body: JSON.stringify({
            content: draft.caption,
            title: draft.title,
          }),
        });

        if (!loomlyRes.ok) {
          const errText = await loomlyRes.text();
          return res.status(502).json({ message: `Loomly API failed: ${errText}` });
        }

        const loomlyData = await loomlyRes.json();
        const updated = await storage.updatePostDraft(id, {
          status: "SENT",
          loomlyPostId: loomlyData.id?.toString() || null,
          loomlyUrl: loomlyData.url || null,
        });
        return res.json(updated);
      }
    } catch (err: any) {
      console.error("Send to Loomly error:", err);
      res.status(500).json({ message: err.message || "Failed to send to Loomly" });
    }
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

  // ── Test Webhook ──
  app.post("/api/test-webhook", async (_req, res) => {
    try {
      const settings = await storage.getIntegrationSettings();
      if (settings.mode === "ZAPIER" && settings.zapierWebhookUrl) {
        const zapRes = await fetch(settings.zapierWebhookUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ test: true, source: "Monthly Content Engine" }),
        });
        if (!zapRes.ok) {
          return res.json({ success: false, message: `Webhook returned ${zapRes.status}` });
        }
        return res.json({ success: true, message: "Webhook test successful." });
      }
      return res.json({ success: false, message: "No webhook URL configured." });
    } catch (err: any) {
      res.json({ success: false, message: err.message || "Webhook test failed." });
    }
  });

  return httpServer;
}
