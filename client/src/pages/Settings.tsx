import { useState, useEffect } from "react";
import Layout from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { Save, CheckCircle2, Loader2, Zap, AlertCircle, Pencil, Eye, Trash2, Lightbulb, PenTool } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useBrand } from "@/lib/brandContext";
import type { IntegrationSettings, PromptTemplates } from "@shared/schema";

export default function Settings() {
  const { toast } = useToast();
  const qc = useQueryClient();

  const { data: settings, isLoading: settingsLoading } = useQuery<IntegrationSettings>({
    queryKey: ["/api/settings"],
  });

  const { data: prompts, isLoading: promptsLoading } = useQuery<PromptTemplates>({
    queryKey: ["/api/prompts"],
  });

  const [settingsForm, setSettingsForm] = useState({
    mode: "ZAPIER",
    zapierWebhookUrl: "",
    loomlyBaseUrl: "",
    loomlyToken: "",
  });

  const AVAILABLE_MODELS = [
    { value: "openai/gpt-4o-mini", label: "GPT-4o Mini" },
    { value: "openai/gpt-4o", label: "GPT-4o" },
    { value: "openai/gpt-4.1", label: "GPT-4.1" },
    { value: "openai/gpt-4.1-mini", label: "GPT-4.1 Mini" },
    { value: "openai/gpt-4.1-nano", label: "GPT-4.1 Nano" },
    { value: "anthropic/claude-sonnet-4", label: "Claude Sonnet 4" },
    { value: "anthropic/claude-3.5-sonnet", label: "Claude 3.5 Sonnet" },
    { value: "anthropic/claude-3.5-haiku", label: "Claude 3.5 Haiku" },
    { value: "google/gemini-2.5-flash-preview", label: "Gemini 2.5 Flash" },
    { value: "google/gemini-2.5-pro-preview", label: "Gemini 2.5 Pro" },
    { value: "deepseek/deepseek-chat-v3-0324", label: "DeepSeek V3" },
    { value: "meta-llama/llama-4-maverick", label: "Llama 4 Maverick" },
  ];

  const [promptsForm, setPromptsForm] = useState({
    ideaExtractionPrompt: "",
    postGenerationPrompt: "",
    postRegenerationPrompt: "",
    ideaExtractionModel: "openai/gpt-4o-mini",
    postGenerationModel: "openai/gpt-4o-mini",
    postRegenerationModel: "openai/gpt-4o-mini",
  });

  const [editingPrompt, setEditingPrompt] = useState<{
    key: keyof typeof promptsForm;
    label: string;
    value: string;
  } | null>(null);

  const { activeBrandId, activeBrand } = useBrand();
  const [brandContextOpen, setBrandContextOpen] = useState(false);
  const [brandContextText, setBrandContextText] = useState("");
  const [brandContextLoading, setBrandContextLoading] = useState(false);

  const [llmStatus, setLlmStatus] = useState<{ tested: boolean; success: boolean; message: string } | null>(null);
  const [confirmClear, setConfirmClear] = useState<"ideas" | "drafts" | null>(null);

  useEffect(() => {
    if (settings) {
      setSettingsForm({
        mode: settings.mode,
        zapierWebhookUrl: settings.zapierWebhookUrl || "",
        loomlyBaseUrl: settings.loomlyBaseUrl || "",
        loomlyToken: settings.loomlyToken || "",
      });
    }
  }, [settings]);

  useEffect(() => {
    if (prompts) {
      setPromptsForm({
        ideaExtractionPrompt: prompts.ideaExtractionPrompt,
        postGenerationPrompt: prompts.postGenerationPrompt,
        postRegenerationPrompt: prompts.postRegenerationPrompt,
        ideaExtractionModel: prompts.ideaExtractionModel || "openai/gpt-4o-mini",
        postGenerationModel: prompts.postGenerationModel || "openai/gpt-4o-mini",
        postRegenerationModel: prompts.postRegenerationModel || "openai/gpt-4o-mini",
      });
    }
  }, [prompts]);

  const saveSettingsMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("PUT", "/api/settings", settingsForm);
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/settings"] });
      toast({ title: "Settings Saved", description: "Integration configuration updated." });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const savePromptsMutation = useMutation({
    mutationFn: async (data?: typeof promptsForm) => {
      const res = await apiRequest("PUT", "/api/prompts", data ?? promptsForm);
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/prompts"] });
      toast({ title: "Prompts Saved", description: "Your prompt templates have been updated." });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const testLlmMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/test-llm");
      return res.json();
    },
    onSuccess: (data: { success: boolean; message: string }) => {
      setLlmStatus({ tested: true, ...data });
    },
    onError: (err: Error) => {
      setLlmStatus({ tested: true, success: false, message: err.message });
    },
  });

  const clearIdeasMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("DELETE", `/api/ideas/clear?brandId=${activeBrandId}`);
      return res.json();
    },
    onSuccess: (data: { cleared: number }) => {
      qc.invalidateQueries({ queryKey: ["/api/ideas"] });
      qc.invalidateQueries({ queryKey: ["/api/posts"] });
      toast({ title: "Ideas Cleared", description: `Removed ${data.cleared} ideas and their associated drafts.` });
      setConfirmClear(null);
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const clearDraftsMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("DELETE", `/api/posts/clear?brandId=${activeBrandId}`);
      return res.json();
    },
    onSuccess: (data: { cleared: number }) => {
      qc.invalidateQueries({ queryKey: ["/api/posts"] });
      toast({ title: "Drafts Cleared", description: `Removed ${data.cleared} post drafts.` });
      setConfirmClear(null);
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const testWebhookMutation = useMutation({
    mutationFn: async () => {
      await saveSettingsMutation.mutateAsync();
      const res = await apiRequest("POST", "/api/test-webhook");
      return res.json();
    },
    onSuccess: (data: { success: boolean; message: string }) => {
      toast({
        title: data.success ? "Webhook OK" : "Webhook Failed",
        description: data.message,
        variant: data.success ? "default" : "destructive",
      });
    },
  });

  if (settingsLoading || promptsLoading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-64">
          <Loader2 className="size-8 animate-spin text-muted-foreground" />
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="max-w-2xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-10">
        <div>
          <h1 data-testid="text-page-title" className="text-3xl font-bold tracking-tight text-foreground">Settings</h1>
          <p className="text-muted-foreground mt-2 text-lg">Manage your integrations and prompt templates.</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>LLM Configuration</CardTitle>
            <CardDescription>Your OpenRouter API key is managed via environment secrets.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              <Button
                data-testid="button-test-llm"
                variant="secondary"
                onClick={() => testLlmMutation.mutate()}
                disabled={testLlmMutation.isPending}
              >
                {testLlmMutation.isPending ? <Loader2 className="size-4 mr-2 animate-spin" /> : <Zap className="size-4 mr-2" />}
                Test Connection
              </Button>
            </div>
            {llmStatus?.tested && (
              <p className={`text-xs flex items-center gap-1 ${llmStatus.success ? "text-green-600" : "text-red-600"}`}>
                {llmStatus.success ? <CheckCircle2 className="size-3" /> : <AlertCircle className="size-3" />}
                {llmStatus.message}
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Prompt Templates</CardTitle>
            <CardDescription>
              Click a prompt title to view and edit it. Use {"{{BRAND_CONTEXT}}"} to inject your brand voice guidelines, and {"{{POST_STYLE}}"} for the selected post style.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-1">
            {([
              { key: "ideaExtractionPrompt" as const, modelKey: "ideaExtractionModel" as const, label: "Idea Extraction Prompt" },
              { key: "postGenerationPrompt" as const, modelKey: "postGenerationModel" as const, label: "Post Generation Prompt" },
              { key: "postRegenerationPrompt" as const, modelKey: "postRegenerationModel" as const, label: "Post Regeneration Prompt" },
            ]).map((item) => (
              <div key={item.key} className="flex items-center gap-2 px-4 py-3 rounded-lg hover:bg-muted/50 transition-colors group">
                <button
                  data-testid={`button-edit-${item.key}`}
                  className="flex-1 flex items-center justify-between text-left"
                  onClick={() => setEditingPrompt({ key: item.key, label: item.label, value: promptsForm[item.key] })}
                >
                  <span className="text-sm font-medium">{item.label}</span>
                  <Pencil className="size-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                </button>
                <Select
                  value={promptsForm[item.modelKey]}
                  onValueChange={(val) => {
                    const updated = { ...promptsForm, [item.modelKey]: val };
                    setPromptsForm(updated);
                    savePromptsMutation.mutate(updated);
                  }}
                >
                  <SelectTrigger data-testid={`select-model-${item.key}`} className="w-[180px] h-8 text-xs shrink-0">
                    <SelectValue placeholder="Select model" />
                  </SelectTrigger>
                  <SelectContent>
                    {AVAILABLE_MODELS.map((m) => (
                      <SelectItem key={m.value} value={m.value} className="text-xs">
                        {m.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ))}
            <div className="pt-3">
              <Button
                data-testid="button-show-brand-context"
                variant="outline"
                size="sm"
                disabled={!activeBrandId || brandContextLoading}
                onClick={async () => {
                  if (!activeBrandId) return;
                  setBrandContextLoading(true);
                  try {
                    const res = await apiRequest("GET", `/api/brand-context/${activeBrandId}`);
                    const data = await res.json();
                    setBrandContextText(data.context);
                    setBrandContextOpen(true);
                  } catch (err: any) {
                    toast({ title: "Error", description: err.message, variant: "destructive" });
                  } finally {
                    setBrandContextLoading(false);
                  }
                }}
              >
                {brandContextLoading ? <Loader2 className="size-4 mr-2 animate-spin" /> : <Eye className="size-4 mr-2" />}
                Show Brand Context{activeBrand ? ` (${activeBrand.name})` : ""}
              </Button>
            </div>
          </CardContent>
        </Card>

        <Dialog open={!!editingPrompt} onOpenChange={(open) => { if (!open) setEditingPrompt(null); }}>
          <DialogContent className="sm:max-w-2xl">
            <DialogHeader>
              <DialogTitle>{editingPrompt?.label}</DialogTitle>
            </DialogHeader>
            <Textarea
              data-testid="input-editing-prompt"
              value={editingPrompt?.value ?? ""}
              onChange={(e) => setEditingPrompt((prev) => prev ? { ...prev, value: e.target.value } : null)}
              className="min-h-[300px] font-mono text-xs leading-relaxed"
            />
            <DialogFooter>
              <Button
                data-testid="button-save-prompt"
                onClick={() => {
                  if (editingPrompt) {
                    const updated = { ...promptsForm, [editingPrompt.key]: editingPrompt.value };
                    setPromptsForm(updated);
                    savePromptsMutation.mutate(updated, {
                      onSuccess: () => setEditingPrompt(null),
                    });
                  }
                }}
                disabled={savePromptsMutation.isPending}
              >
                {savePromptsMutation.isPending ? <Loader2 className="size-4 mr-2 animate-spin" /> : <Save className="size-4 mr-2" />}
                Save
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={brandContextOpen} onOpenChange={setBrandContextOpen}>
          <DialogContent className="sm:max-w-2xl">
            <DialogHeader>
              <DialogTitle>Brand Context Preview{activeBrand ? ` — ${activeBrand.name}` : ""}</DialogTitle>
            </DialogHeader>
            <pre
              data-testid="text-brand-context-preview"
              className="whitespace-pre-wrap font-mono text-xs leading-relaxed bg-muted/50 rounded-lg p-4 max-h-[400px] overflow-y-auto"
            >
              {brandContextText}
            </pre>
          </DialogContent>
        </Dialog>

        <Card>
          <CardHeader>
            <CardTitle>Clear Workbench Data</CardTitle>
            <CardDescription>
              Remove ideas or drafts for the active brand. This is a workbench — clear data once you've sent drafts to your social media manager.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-4">
              <Button
                data-testid="button-clear-drafts"
                variant="outline"
                className="flex-1 border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
                disabled={!activeBrandId || clearDraftsMutation.isPending}
                onClick={() => setConfirmClear("drafts")}
              >
                {clearDraftsMutation.isPending ? <Loader2 className="size-4 mr-2 animate-spin" /> : <PenTool className="size-4 mr-2" />}
                Clear Drafts
              </Button>
              <Button
                data-testid="button-clear-ideas"
                variant="outline"
                className="flex-1 border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
                disabled={!activeBrandId || clearIdeasMutation.isPending}
                onClick={() => setConfirmClear("ideas")}
              >
                {clearIdeasMutation.isPending ? <Loader2 className="size-4 mr-2 animate-spin" /> : <Lightbulb className="size-4 mr-2" />}
                Clear Ideas
              </Button>
            </div>
            {!activeBrandId && (
              <p className="text-xs text-muted-foreground">Select a brand to clear its data.</p>
            )}
          </CardContent>
        </Card>

        <Dialog open={!!confirmClear} onOpenChange={(open) => { if (!open) setConfirmClear(null); }}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {confirmClear === "ideas" ? "Clear All Ideas?" : "Clear All Drafts?"}
              </DialogTitle>
            </DialogHeader>
            <p className="text-sm text-muted-foreground">
              {confirmClear === "ideas"
                ? "This will permanently remove all ideas and their associated post drafts for the active brand. This cannot be undone."
                : "This will permanently remove all post drafts for the active brand. Your ideas will be kept. This cannot be undone."}
            </p>
            <DialogFooter>
              <Button variant="outline" onClick={() => setConfirmClear(null)}>Cancel</Button>
              <Button
                data-testid="button-confirm-clear"
                variant="destructive"
                disabled={clearIdeasMutation.isPending || clearDraftsMutation.isPending}
                onClick={() => {
                  if (confirmClear === "ideas") clearIdeasMutation.mutate();
                  else clearDraftsMutation.mutate();
                }}
              >
                {(clearIdeasMutation.isPending || clearDraftsMutation.isPending) && <Loader2 className="size-4 mr-2 animate-spin" />}
                {confirmClear === "ideas" ? "Clear Ideas" : "Clear Drafts"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Card>
          <CardHeader>
            <CardTitle>Loomly Integration</CardTitle>
            <CardDescription>Choose how you want to send drafts to Loomly.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <RadioGroup value={settingsForm.mode} onValueChange={(val) => setSettingsForm({ ...settingsForm, mode: val })} className="grid grid-cols-2 gap-4">
              <div>
                <RadioGroupItem value="ZAPIER" id="zapier" className="peer sr-only" />
                <Label
                  htmlFor="zapier"
                  className="flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary"
                >
                  <span className="mb-2 text-lg font-semibold">Zapier Webhook</span>
                  <span className="text-center text-sm text-muted-foreground">Send JSON payload to a Zapier Catch Hook</span>
                </Label>
              </div>
              <div>
                <RadioGroupItem value="DIRECT" id="direct" className="peer sr-only" />
                <Label
                  htmlFor="direct"
                  className="flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary"
                >
                  <span className="mb-2 text-lg font-semibold">Direct API</span>
                  <span className="text-center text-sm text-muted-foreground">Connect directly to Loomly API (Enterprise)</span>
                </Label>
              </div>
            </RadioGroup>

            {settingsForm.mode === "ZAPIER" && (
              <div className="space-y-2 animate-in fade-in slide-in-from-top-2">
                <Label>Zapier Webhook URL</Label>
                <Input
                  data-testid="input-zapier-webhook"
                  placeholder="https://hooks.zapier.com/hooks/catch/..."
                  value={settingsForm.zapierWebhookUrl}
                  onChange={(e) => setSettingsForm({ ...settingsForm, zapierWebhookUrl: e.target.value })}
                />
              </div>
            )}

            {settingsForm.mode === "DIRECT" && (
              <div className="space-y-4 animate-in fade-in slide-in-from-top-2">
                <div className="space-y-2">
                  <Label>Loomly Base URL</Label>
                  <Input
                    data-testid="input-loomly-url"
                    placeholder="https://api.loomly.com/v1"
                    value={settingsForm.loomlyBaseUrl}
                    onChange={(e) => setSettingsForm({ ...settingsForm, loomlyBaseUrl: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>API Token</Label>
                  <Input
                    data-testid="input-loomly-token"
                    type="password"
                    placeholder="loomly_token_..."
                    value={settingsForm.loomlyToken}
                    onChange={(e) => setSettingsForm({ ...settingsForm, loomlyToken: e.target.value })}
                  />
                </div>
              </div>
            )}

            <div className="flex gap-4 pt-2">
               <Button
                 data-testid="button-save-settings"
                 onClick={() => saveSettingsMutation.mutate()}
                 disabled={saveSettingsMutation.isPending}
                 className="flex-1"
               >
                 {saveSettingsMutation.isPending ? <Loader2 className="size-4 mr-2 animate-spin" /> : <Save className="size-4 mr-2" />}
                 Save Configuration
               </Button>
               <Button
                 data-testid="button-test-webhook"
                 variant="outline"
                 onClick={() => testWebhookMutation.mutate()}
                 disabled={testWebhookMutation.isPending}
               >
                 {testWebhookMutation.isPending ? <Loader2 className="size-4 mr-2 animate-spin" /> : null}
                 Test Connection
               </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
