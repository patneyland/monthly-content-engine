import { useState, useEffect } from "react";
import Layout from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandInput, CommandList, CommandEmpty, CommandGroup, CommandItem } from "@/components/ui/command";
import { useToast } from "@/hooks/use-toast";
import { Save, CheckCircle2, Loader2, AlertCircle, Pencil, Eye, Trash2, Lightbulb, PenTool, Download, ChevronLeft, ChevronRight, FileText, Check, ChevronsUpDown, Zap } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useBrand } from "@/lib/brandContext";
import type { IntegrationSettings, PromptTemplates, LlmRequestLog } from "@shared/schema";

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
    bufferAccessToken: "",
    bufferOrganizationId: "",
    bufferChannelId: "",
  });

  const { data: availableModels = [] } = useQuery<{ id: string; name: string }[]>({
    queryKey: ["/api/models"],
    queryFn: async () => {
      const res = await fetch("/api/models");
      if (!res.ok) throw new Error("Failed to fetch models");
      return res.json();
    },
    staleTime: 1000 * 60 * 60,
  });

  const [promptsForm, setPromptsForm] = useState({
    ideaExtractionPrompt: "",
    postGenerationPrompt: "",
    postRegenerationPrompt: "",
    editDraftPrompt: "",
    ideaExtractionModel: "openai/gpt-4o-mini",
    postGenerationModel: "openai/gpt-4o-mini",
    postRegenerationModel: "openai/gpt-4o-mini",
    editDraftModel: "openai/gpt-4o-mini",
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
  const [openModelPopover, setOpenModelPopover] = useState<string | null>(null);
  const [confirmClearLogs, setConfirmClearLogs] = useState(false);
  const [viewingLog, setViewingLog] = useState<LlmRequestLog | null>(null);
  const [logPage, setLogPage] = useState(0);
  const LOG_PAGE_SIZE = 10;

  useEffect(() => {
    if (settings) {
      setSettingsForm({
        bufferAccessToken: settings.bufferAccessToken || "",
        bufferOrganizationId: settings.bufferOrganizationId || "",
        bufferChannelId: settings.bufferChannelId || "",
      });
    }
  }, [settings]);

  useEffect(() => {
    if (prompts) {
      setPromptsForm({
        ideaExtractionPrompt: prompts.ideaExtractionPrompt,
        postGenerationPrompt: prompts.postGenerationPrompt,
        postRegenerationPrompt: prompts.postRegenerationPrompt,
        editDraftPrompt: prompts.editDraftPrompt || "",
        ideaExtractionModel: prompts.ideaExtractionModel || "openai/gpt-4o-mini",
        postGenerationModel: prompts.postGenerationModel || "openai/gpt-4o-mini",
        postRegenerationModel: prompts.postRegenerationModel || "openai/gpt-4o-mini",
        editDraftModel: prompts.editDraftModel || "openai/gpt-4o-mini",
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

  const { data: logsData, isLoading: logsLoading } = useQuery<{ logs: LlmRequestLog[]; total: number }>({
    queryKey: ["/api/llm-logs", logPage],
    queryFn: async () => {
      const res = await fetch(`/api/llm-logs?limit=${LOG_PAGE_SIZE}&offset=${logPage * LOG_PAGE_SIZE}`);
      if (!res.ok) throw new Error("Failed to fetch logs");
      return res.json();
    },
  });

  const clearLogsMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("DELETE", "/api/llm-logs");
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/llm-logs"] });
      setLogPage(0);
      setConfirmClearLogs(false);
      toast({ title: "Logs Cleared", description: "All LLM request logs have been removed." });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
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
            <CardDescription className="space-y-2">
              <span>Click a prompt title to view and edit it.</span>
              <span className="block text-xs font-medium text-muted-foreground/80 mt-1">Available variables:</span>
              <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 text-xs">
                <span><code className="bg-muted px-1 py-0.5 rounded font-mono text-[11px]">{"{{BRAND_CONTEXT}}"}</code> full brand identity</span>
                <span><code className="bg-muted px-1 py-0.5 rounded font-mono text-[11px]">{"{{OVERVIEW}}"}</code> mission & audience</span>
                <span><code className="bg-muted px-1 py-0.5 rounded font-mono text-[11px]">{"{{WRITING_STYLE}}"}</code> tone & examples</span>
                <span><code className="bg-muted px-1 py-0.5 rounded font-mono text-[11px]">{"{{STRICT_RULES}}"}</code> do/don't rules & banned phrases</span>
                <span><code className="bg-muted px-1 py-0.5 rounded font-mono text-[11px]">{"{{POST_STYLE}}"}</code> selected post type</span>
                <span><code className="bg-muted px-1 py-0.5 rounded font-mono text-[11px]">{"{{TRANSCRIPT}}"}</code> call transcript</span>
                <span><code className="bg-muted px-1 py-0.5 rounded font-mono text-[11px]">{"{{NOTES}}"}</code> transcript notes</span>
                <span><code className="bg-muted px-1 py-0.5 rounded font-mono text-[11px]">{"{{IDEA_TITLE}}"}</code> idea title</span>
                <span><code className="bg-muted px-1 py-0.5 rounded font-mono text-[11px]">{"{{IDEA_DESCRIPTION}}"}</code> idea description</span>
                <span><code className="bg-muted px-1 py-0.5 rounded font-mono text-[11px]">{"{{INSTRUCTIONS}}"}</code> additional instructions</span>
                <span><code className="bg-muted px-1 py-0.5 rounded font-mono text-[11px]">{"{{CURRENT_DRAFT}}"}</code> existing draft text</span>
                <span><code className="bg-muted px-1 py-0.5 rounded font-mono text-[11px]">{"{{EDIT_INSTRUCTIONS}}"}</code> edit-specific instructions</span>
              </div>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-1">
            {([
              { key: "ideaExtractionPrompt" as const, modelKey: "ideaExtractionModel" as const, label: "Idea Extraction Prompt" },
              { key: "postGenerationPrompt" as const, modelKey: "postGenerationModel" as const, label: "Post Generation Prompt" },
              { key: "postRegenerationPrompt" as const, modelKey: "postRegenerationModel" as const, label: "Regenerate Draft Prompt" },
              { key: "editDraftPrompt" as const, modelKey: "editDraftModel" as const, label: "Edit Draft Prompt" },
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
                <Popover open={openModelPopover === item.key} onOpenChange={(open) => setOpenModelPopover(open ? item.key : null)}>
                  <PopoverTrigger asChild>
                    <Button
                      data-testid={`select-model-${item.key}`}
                      variant="outline"
                      role="combobox"
                      aria-expanded={openModelPopover === item.key}
                      className="w-[220px] h-8 text-xs shrink-0 justify-between font-normal"
                    >
                      {availableModels.find((m) => m.id === promptsForm[item.modelKey])?.name ?? "Select model"}
                      <ChevronsUpDown className="ml-2 h-3 w-3 shrink-0 opacity-50" />
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-[220px] p-0" align="start">
                    <Command>
                      <CommandInput placeholder="Search models..." className="h-8 text-xs" />
                      <CommandList>
                        <CommandEmpty className="py-3 text-xs">No model found.</CommandEmpty>
                        <CommandGroup>
                          {availableModels.map((m) => (
                            <CommandItem
                              key={m.id}
                              value={m.name}
                              className="text-xs"
                              onSelect={() => {
                                const updated = { ...promptsForm, [item.modelKey]: m.id };
                                setPromptsForm(updated);
                                savePromptsMutation.mutate(updated);
                                setOpenModelPopover(null);
                              }}
                            >
                              <Check className={`mr-2 h-3 w-3 ${promptsForm[item.modelKey] === m.id ? "opacity-100" : "opacity-0"}`} />
                              {m.name}
                            </CommandItem>
                          ))}
                        </CommandGroup>
                      </CommandList>
                    </Command>
                  </PopoverContent>
                </Popover>
              </div>
            ))}
            <div className="pt-3 flex gap-2">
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
              <Button
                data-testid="button-reset-prompts"
                variant="outline"
                size="sm"
                className="border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
                disabled={savePromptsMutation.isPending}
                onClick={async () => {
                  try {
                    const res = await apiRequest("POST", "/api/prompts/reset");
                    const data = await res.json();
                    setPromptsForm({
                      ideaExtractionPrompt: data.ideaExtractionPrompt,
                      postGenerationPrompt: data.postGenerationPrompt,
                      postRegenerationPrompt: data.postRegenerationPrompt,
                      editDraftPrompt: data.editDraftPrompt || "",
                      ideaExtractionModel: data.ideaExtractionModel || "openai/gpt-4o-mini",
                      postGenerationModel: data.postGenerationModel || "openai/gpt-4o-mini",
                      postRegenerationModel: data.postRegenerationModel || "openai/gpt-4o-mini",
                      editDraftModel: data.editDraftModel || "openai/gpt-4o-mini",
                    });
                    qc.invalidateQueries({ queryKey: ["/api/prompts"] });
                    toast({ title: "Prompts Reset", description: "All prompt templates have been reset to defaults." });
                  } catch (err: any) {
                    toast({ title: "Error", description: err.message, variant: "destructive" });
                  }
                }}
              >
                <Trash2 className="size-4 mr-2" />
                Reset to Defaults
              </Button>
            </div>
          </CardContent>
        </Card>

        <Dialog open={!!editingPrompt} onOpenChange={(open) => { if (!open) setEditingPrompt(null); }}>
          <DialogContent className="sm:max-w-2xl">
            <DialogHeader>
              <DialogTitle>{editingPrompt?.label}</DialogTitle>
              <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 text-xs text-muted-foreground pt-1">
                <span><code className="bg-muted px-1 py-0.5 rounded font-mono text-[11px]">{"{{BRAND_CONTEXT}}"}</code> full brand identity</span>
                <span><code className="bg-muted px-1 py-0.5 rounded font-mono text-[11px]">{"{{OVERVIEW}}"}</code> mission & audience</span>
                <span><code className="bg-muted px-1 py-0.5 rounded font-mono text-[11px]">{"{{WRITING_STYLE}}"}</code> tone & examples</span>
                <span><code className="bg-muted px-1 py-0.5 rounded font-mono text-[11px]">{"{{STRICT_RULES}}"}</code> do/don't rules & banned phrases</span>
                <span><code className="bg-muted px-1 py-0.5 rounded font-mono text-[11px]">{"{{POST_STYLE}}"}</code> selected post type</span>
                <span><code className="bg-muted px-1 py-0.5 rounded font-mono text-[11px]">{"{{TRANSCRIPT}}"}</code> call transcript</span>
                <span><code className="bg-muted px-1 py-0.5 rounded font-mono text-[11px]">{"{{NOTES}}"}</code> transcript notes</span>
                <span><code className="bg-muted px-1 py-0.5 rounded font-mono text-[11px]">{"{{IDEA_TITLE}}"}</code> idea title</span>
                <span><code className="bg-muted px-1 py-0.5 rounded font-mono text-[11px]">{"{{IDEA_DESCRIPTION}}"}</code> idea description</span>
                <span><code className="bg-muted px-1 py-0.5 rounded font-mono text-[11px]">{"{{INSTRUCTIONS}}"}</code> additional instructions</span>
                <span><code className="bg-muted px-1 py-0.5 rounded font-mono text-[11px]">{"{{CURRENT_DRAFT}}"}</code> existing draft text</span>
                <span><code className="bg-muted px-1 py-0.5 rounded font-mono text-[11px]">{"{{EDIT_INSTRUCTIONS}}"}</code> edit-specific instructions</span>
              </div>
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

        <BufferIntegrationCard
          settingsForm={settingsForm}
          setSettingsForm={setSettingsForm}
          saveSettingsMutation={saveSettingsMutation}
        />

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="size-5" />
              LLM Request Log
            </CardTitle>
            <CardDescription>View all LLM API requests with prompt details, token counts, model, and timing.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              <a href="/api/llm-logs/download" download>
                <Button data-testid="button-download-logs" variant="outline" size="sm">
                  <Download className="size-4 mr-2" />
                  Download CSV
                </Button>
              </a>
              <Button
                data-testid="button-clear-logs"
                variant="outline"
                size="sm"
                className="border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={() => setConfirmClearLogs(true)}
              >
                <Trash2 className="size-4 mr-2" />
                Clear Logs
              </Button>
            </div>

            {logsLoading ? (
              <div className="flex items-center justify-center h-24">
                <Loader2 className="size-5 animate-spin text-muted-foreground" />
              </div>
            ) : !logsData?.logs.length ? (
              <p data-testid="text-no-logs" className="text-sm text-muted-foreground text-center py-6">No LLM requests logged yet.</p>
            ) : (
              <>
                <div className="overflow-x-auto rounded-lg border">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b bg-muted/50">
                        <th className="text-left p-2 font-medium">Time</th>
                        <th className="text-left p-2 font-medium">Type</th>
                        <th className="text-left p-2 font-medium">Model</th>
                        <th className="text-left p-2 font-medium min-w-[200px]">Prompt</th>
                        <th className="text-left p-2 font-medium min-w-[200px]">Response</th>
                        <th className="text-right p-2 font-medium">Input Tokens</th>
                        <th className="text-right p-2 font-medium">Output Tokens</th>
                        <th className="text-right p-2 font-medium">Cost</th>
                        <th className="text-right p-2 font-medium">Duration</th>
                      </tr>
                    </thead>
                    <tbody>
                      {logsData.logs.map((log) => (
                        <tr key={log.id} data-testid={`row-log-${log.id}`} className="border-b last:border-0 hover:bg-muted/30 transition-colors cursor-pointer" onClick={() => setViewingLog(log)}>
                          <td className="p-2 whitespace-nowrap text-muted-foreground">
                            {new Date(log.createdAt).toLocaleString()}
                          </td>
                          <td className="p-2">
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-primary/10 text-primary font-medium text-[10px]">
                              {log.requestType.replace(/_/g, " ")}
                            </span>
                          </td>
                          <td className="p-2 whitespace-nowrap font-mono">{log.model.split("/").pop()}</td>
                          <td className="p-2 max-w-[300px] truncate text-muted-foreground" title={log.promptMessage}>
                            {log.promptMessage.substring(0, 120)}{log.promptMessage.length > 120 ? "..." : ""}
                          </td>
                          <td className="p-2 max-w-[300px] truncate text-muted-foreground" title={log.responseMessage}>
                            {(log.responseMessage || "").substring(0, 120)}{(log.responseMessage || "").length > 120 ? "..." : ""}
                          </td>
                          <td className="p-2 text-right whitespace-nowrap font-mono">
                            {log.promptTokens.toLocaleString()}
                          </td>
                          <td className="p-2 text-right whitespace-nowrap font-mono">
                            {log.completionTokens.toLocaleString()}
                          </td>
                          <td className="p-2 text-right whitespace-nowrap font-mono">
                            {log.cost > 0 ? `$${log.cost.toFixed(4)}` : "—"}
                          </td>
                          <td className="p-2 text-right whitespace-nowrap font-mono">
                            {(log.durationMs / 1000).toFixed(1)}s
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex items-center justify-between">
                  <p className="text-xs text-muted-foreground">
                    Showing {logPage * LOG_PAGE_SIZE + 1}–{Math.min((logPage + 1) * LOG_PAGE_SIZE, logsData.total)} of {logsData.total}
                  </p>
                  <div className="flex gap-1">
                    <Button
                      data-testid="button-logs-prev"
                      variant="outline"
                      size="sm"
                      disabled={logPage === 0}
                      onClick={() => setLogPage((p) => Math.max(0, p - 1))}
                    >
                      <ChevronLeft className="size-4" />
                    </Button>
                    <Button
                      data-testid="button-logs-next"
                      variant="outline"
                      size="sm"
                      disabled={(logPage + 1) * LOG_PAGE_SIZE >= (logsData?.total || 0)}
                      onClick={() => setLogPage((p) => p + 1)}
                    >
                      <ChevronRight className="size-4" />
                    </Button>
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <Dialog open={confirmClearLogs} onOpenChange={setConfirmClearLogs}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Clear All LLM Logs?</DialogTitle>
            </DialogHeader>
            <p className="text-sm text-muted-foreground">
              This will permanently remove all LLM request logs. Consider downloading a CSV backup first. This cannot be undone.
            </p>
            <DialogFooter>
              <Button variant="outline" onClick={() => setConfirmClearLogs(false)}>Cancel</Button>
              <Button
                data-testid="button-confirm-clear-logs"
                variant="destructive"
                disabled={clearLogsMutation.isPending}
                onClick={() => clearLogsMutation.mutate()}
              >
                {clearLogsMutation.isPending && <Loader2 className="size-4 mr-2 animate-spin" />}
                Clear Logs
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={!!viewingLog} onOpenChange={(open) => !open && setViewingLog(null)}>
          <DialogContent className="max-w-4xl max-h-[85vh] flex flex-col">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <FileText className="size-5" />
                LLM Request Details
                {viewingLog && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-primary/10 text-primary font-medium text-xs ml-2">
                    {viewingLog.requestType.replace(/_/g, " ")}
                  </span>
                )}
              </DialogTitle>
            </DialogHeader>
            {viewingLog && (
              <div className="flex-1 overflow-y-auto space-y-4 min-h-0">
                <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
                  <span>Model: <span className="font-mono text-foreground">{viewingLog.model}</span></span>
                  <span>Tokens: <span className="font-mono text-foreground">{viewingLog.promptTokens.toLocaleString()} in / {viewingLog.completionTokens.toLocaleString()} out</span></span>
                  {viewingLog.cost > 0 && <span>Cost: <span className="font-mono text-foreground">${viewingLog.cost.toFixed(4)}</span></span>}
                  <span>Duration: <span className="font-mono text-foreground">{(viewingLog.durationMs / 1000).toFixed(1)}s</span></span>
                  <span>Time: {new Date(viewingLog.createdAt).toLocaleString()}</span>
                </div>
                <div>
                  <h4 className="text-sm font-semibold mb-2">Full Prompt (sent to OpenRouter)</h4>
                  <pre data-testid="text-full-prompt" className="text-xs bg-muted/50 border rounded-lg p-4 whitespace-pre-wrap break-words overflow-y-auto max-h-[40vh] font-mono">
                    {viewingLog.promptMessage}
                  </pre>
                </div>
                <div>
                  <h4 className="text-sm font-semibold mb-2">Response</h4>
                  <pre data-testid="text-full-response" className="text-xs bg-muted/50 border rounded-lg p-4 whitespace-pre-wrap break-words overflow-y-auto max-h-[30vh] font-mono">
                    {viewingLog.responseMessage}
                  </pre>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
}

function BufferIntegrationCard({
  settingsForm,
  setSettingsForm,
  saveSettingsMutation,
}: {
  settingsForm: { bufferAccessToken: string; bufferOrganizationId: string; bufferChannelId: string };
  setSettingsForm: (form: any) => void;
  saveSettingsMutation: any;
}) {
  const { toast } = useToast();
  const qc = useQueryClient();

  const hasToken = !!settingsForm.bufferAccessToken.trim();

  const { data: orgs = [], isLoading: orgsLoading, refetch: refetchOrgs } = useQuery<{ id: string; name: string; ownerEmail: string }[]>({
    queryKey: ["/api/buffer/organizations"],
    queryFn: async () => {
      const res = await fetch("/api/buffer/organizations");
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.message || "Failed to fetch organizations");
      }
      return res.json();
    },
    enabled: false,
  });

  const { data: channels = [], isLoading: channelsLoading, refetch: refetchChannels } = useQuery<{ id: string; name: string; displayName: string; service: string }[]>({
    queryKey: ["/api/buffer/channels", settingsForm.bufferOrganizationId],
    queryFn: async () => {
      const res = await fetch(`/api/buffer/channels/${settingsForm.bufferOrganizationId}`);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.message || "Failed to fetch channels");
      }
      return res.json();
    },
    enabled: false,
  });

  const handleLoadOrgs = async () => {
    try {
      await saveSettingsMutation.mutateAsync();
      await refetchOrgs();
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  const handleOrgChange = async (orgId: string) => {
    setSettingsForm({ ...settingsForm, bufferOrganizationId: orgId, bufferChannelId: "" });
    setTimeout(async () => {
      try {
        const res = await fetch(`/api/buffer/channels/${orgId}`);
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.message || "Failed to fetch channels");
        }
        const data = await res.json();
        qc.setQueryData(["/api/buffer/channels", orgId], data);
      } catch (err: any) {
        toast({ title: "Error", description: err.message, variant: "destructive" });
      }
    }, 0);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Buffer Integration</CardTitle>
        <CardDescription>Connect to Buffer to publish drafts directly. Provide your Buffer access token, then select an organization and channel.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label>Buffer Access Token</Label>
          <Input
            data-testid="input-buffer-token"
            type="password"
            placeholder="Your Buffer access token..."
            value={settingsForm.bufferAccessToken}
            onChange={(e) => setSettingsForm({ ...settingsForm, bufferAccessToken: e.target.value })}
          />
        </div>

        <div className="flex gap-2">
          <Button
            data-testid="button-save-settings"
            onClick={() => saveSettingsMutation.mutate()}
            disabled={saveSettingsMutation.isPending}
          >
            {saveSettingsMutation.isPending ? <Loader2 className="size-4 mr-2 animate-spin" /> : <Save className="size-4 mr-2" />}
            Save Token
          </Button>
          {hasToken && (
            <Button
              data-testid="button-load-orgs"
              variant="outline"
              onClick={handleLoadOrgs}
              disabled={orgsLoading || saveSettingsMutation.isPending}
            >
              {orgsLoading ? <Loader2 className="size-4 mr-2 animate-spin" /> : null}
              Load Organizations
            </Button>
          )}
        </div>

        {orgs.length > 0 && (
          <div className="space-y-2">
            <Label>Organization</Label>
            <select
              data-testid="select-buffer-org"
              className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              value={settingsForm.bufferOrganizationId}
              onChange={(e) => handleOrgChange(e.target.value)}
            >
              <option value="">Select an organization...</option>
              {orgs.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name} ({org.ownerEmail})
                </option>
              ))}
            </select>
          </div>
        )}

        {channels.length > 0 && settingsForm.bufferOrganizationId && (
          <div className="space-y-2">
            <Label>Channel</Label>
            <select
              data-testid="select-buffer-channel"
              className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              value={settingsForm.bufferChannelId}
              onChange={(e) => setSettingsForm({ ...settingsForm, bufferChannelId: e.target.value })}
            >
              <option value="">Select a channel...</option>
              {channels.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  {ch.displayName || ch.name} ({ch.service})
                </option>
              ))}
            </select>
          </div>
        )}

        {settingsForm.bufferChannelId && (
          <Button
            data-testid="button-save-buffer-config"
            onClick={() => saveSettingsMutation.mutate()}
            disabled={saveSettingsMutation.isPending}
          >
            {saveSettingsMutation.isPending ? <Loader2 className="size-4 mr-2 animate-spin" /> : <CheckCircle2 className="size-4 mr-2" />}
            Save Buffer Configuration
          </Button>
        )}

        {channelsLoading && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            Loading channels...
          </div>
        )}
      </CardContent>
    </Card>
  );
}
