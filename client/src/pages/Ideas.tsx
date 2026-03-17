import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import Layout from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Sparkles, ArrowRight, Loader2, Inbox, ChevronDown, Plus, CheckSquare, Pencil, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import type { Idea } from "@shared/schema";
import { useBrand } from "@/lib/brandContext";
import MonthTabs from "@/components/MonthTabs";

type IdeaWithMonth = Idea & { targetMonth: string };

export default function Ideas() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const qc = useQueryClient();
  const { activeBrandId, activeBrand } = useBrand();
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newPostStyle, setNewPostStyle] = useState("");
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editingIdea, setEditingIdea] = useState<Idea | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editPostStyle, setEditPostStyle] = useState("");
  const [activeMonth, setActiveMonth] = useState<string>("");
  const [newTargetMonth, setNewTargetMonth] = useState("");

  const postStyles = activeBrand?.postStyles ?? [];

  const { data: allIdeas = [], isLoading } = useQuery<IdeaWithMonth[]>({
    queryKey: ["/api/ideas", activeBrandId],
    queryFn: async () => {
      const res = await fetch(`/api/ideas?brandId=${activeBrandId}`);
      if (!res.ok) throw new Error("Failed to fetch ideas");
      return res.json();
    },
    enabled: !!activeBrandId,
  });

  const months = [...new Set(allIdeas.map(i => i.targetMonth).filter(Boolean))];
  const sortedMonths = [...months].sort((a, b) => b.localeCompare(a));
  const effectiveMonth = activeMonth && months.includes(activeMonth) ? activeMonth : (sortedMonths[0] || "");
  const ideas = effectiveMonth ? allIdeas.filter(i => i.targetMonth === effectiveMonth) : allIdeas;

  useEffect(() => {
    if (effectiveMonth && effectiveMonth !== activeMonth) {
      setActiveMonth(effectiveMonth);
    }
  }, [effectiveMonth]);

  const toggleMutation = useMutation({
    mutationFn: async ({ id, included }: { id: number; included: boolean }) => {
      const res = await apiRequest("PATCH", `/api/ideas/${id}`, { included });
      return res.json();
    },
    onMutate: async ({ id, included }) => {
      await qc.cancelQueries({ queryKey: ["/api/ideas", activeBrandId] });
      const previous = qc.getQueryData<Idea[]>(["/api/ideas", activeBrandId]);
      qc.setQueryData<Idea[]>(["/api/ideas", activeBrandId], (old) =>
        old?.map((idea) => (idea.id === id ? { ...idea, included } : idea))
      );
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        qc.setQueryData(["/api/ideas", activeBrandId], context.previous);
      }
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["/api/ideas", activeBrandId] });
    },
  });

  const styleMutation = useMutation({
    mutationFn: async ({ id, postStyle }: { id: number; postStyle: string | null }) => {
      const res = await apiRequest("PATCH", `/api/ideas/${id}`, { postStyle });
      return res.json();
    },
    onMutate: async ({ id, postStyle }) => {
      await qc.cancelQueries({ queryKey: ["/api/ideas", activeBrandId] });
      const previous = qc.getQueryData<Idea[]>(["/api/ideas", activeBrandId]);
      qc.setQueryData<Idea[]>(["/api/ideas", activeBrandId], (old) =>
        old?.map((idea) => (idea.id === id ? { ...idea, postStyle } : idea))
      );
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        qc.setQueryData(["/api/ideas", activeBrandId], context.previous);
      }
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["/api/ideas", activeBrandId] });
    },
  });

  const addIdeaMutation = useMutation({
    mutationFn: async (data: { title: string; description: string; brandVoiceId: number; postStyle?: string; targetMonth?: string }) => {
      const res = await apiRequest("POST", "/api/ideas/manual", data);
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/ideas", activeBrandId] });
      toast({ title: "Idea Added", description: "Your new content idea has been added." });
      setAddDialogOpen(false);
      setNewTitle("");
      setNewDescription("");
      setNewPostStyle("");
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const editIdeaMutation = useMutation({
    mutationFn: async ({ id, title, description, postStyle }: { id: number; title: string; description: string; postStyle: string | null }) => {
      const res = await apiRequest("PATCH", `/api/ideas/${id}`, { title, description, postStyle });
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/ideas", activeBrandId] });
      toast({ title: "Idea Updated", description: "Your idea has been updated." });
      setEditDialogOpen(false);
      setEditingIdea(null);
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const deleteIdeaMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await apiRequest("DELETE", `/api/ideas/${id}`);
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/ideas", activeBrandId] });
      toast({ title: "Idea Deleted", description: "The idea has been removed." });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const [generatingSingleId, setGeneratingSingleId] = useState<number | null>(null);

  const generateMutation = useMutation({
    mutationFn: async (ideaIds: number[]) => {
      const res = await apiRequest("POST", "/api/generate-posts", { ideaIds, brandVoiceId: activeBrandId });
      return res.json();
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["/api/posts"] });
      toast({
        title: "Posts Generated",
        description: `Successfully generated ${data.length} drafts.`,
      });
      setLocation("/posts");
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const generateSingleMutation = useMutation({
    mutationFn: async (ideaId: number) => {
      setGeneratingSingleId(ideaId);
      const res = await apiRequest("POST", "/api/generate-posts", { ideaIds: [ideaId], brandVoiceId: activeBrandId });
      return res.json();
    },
    onSuccess: (data) => {
      setGeneratingSingleId(null);
      qc.invalidateQueries({ queryKey: ["/api/posts"] });
      toast({
        title: "Post Generated",
        description: `Successfully generated 1 draft.`,
      });
      setLocation("/posts");
    },
    onError: (err: Error) => {
      setGeneratingSingleId(null);
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const selectAllMutation = useMutation({
    mutationFn: async ({ ids, included }: { ids: number[]; included: boolean }) => {
      const res = await apiRequest("PATCH", "/api/ideas/bulk", { ids, included });
      return res.json();
    },
    onMutate: async ({ ids, included }) => {
      await qc.cancelQueries({ queryKey: ["/api/ideas", activeBrandId] });
      const previous = qc.getQueryData<Idea[]>(["/api/ideas", activeBrandId]);
      qc.setQueryData<Idea[]>(["/api/ideas", activeBrandId], (old) =>
        old?.map((idea) => (ids.includes(idea.id) ? { ...idea, included } : idea))
      );
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) {
        qc.setQueryData(["/api/ideas", activeBrandId], context.previous);
      }
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: ["/api/ideas", activeBrandId] });
    },
  });

  const selectedIds = ideas.filter(i => i.included).map(i => i.id);
  const allSelected = ideas.length > 0 && selectedIds.length === ideas.length;

  const handleSelectAll = () => {
    const ids = ideas.map(i => i.id);
    selectAllMutation.mutate({ ids, included: !allSelected });
  };

  const openEditDialog = (idea: Idea) => {
    setEditingIdea(idea);
    setEditTitle(idea.title);
    setEditDescription(idea.description ?? "");
    setEditPostStyle(idea.postStyle ?? "");
    setEditDialogOpen(true);
  };

  const handleEditIdea = () => {
    if (!editingIdea || !editTitle.trim()) {
      toast({ title: "Title required", description: "Please enter a title for your idea.", variant: "destructive" });
      return;
    }
    editIdeaMutation.mutate({
      id: editingIdea.id,
      title: editTitle.trim(),
      description: editDescription.trim(),
      postStyle: editPostStyle || null,
    });
  };

  const handleDeleteIdea = (id: number) => {
    deleteIdeaMutation.mutate(id);
  };

  const handleGenerate = () => {
    if (selectedIds.length === 0) {
      toast({
        title: "No ideas selected",
        description: "Please select at least one idea to generate posts.",
        variant: "destructive",
      });
      return;
    }
    generateMutation.mutate(selectedIds);
  };

  const handleAddIdea = () => {
    if (!newTitle.trim()) {
      toast({ title: "Title required", description: "Please enter a title for your idea.", variant: "destructive" });
      return;
    }
    addIdeaMutation.mutate({
      title: newTitle.trim(),
      description: newDescription.trim(),
      brandVoiceId: activeBrandId!,
      postStyle: newPostStyle || undefined,
      targetMonth: newTargetMonth || effectiveMonth || undefined,
    });
  };

  if (isLoading) {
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
      <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 data-testid="text-page-title" className="text-3xl font-bold tracking-tight text-foreground">Review Ideas</h1>
            <p className="text-muted-foreground mt-2 text-lg">Select the best concepts to turn into LinkedIn posts.</p>
          </div>
          <div className="flex gap-2 shrink-0">
            <Button
              data-testid="button-select-all"
              onClick={handleSelectAll}
              variant="outline"
              disabled={ideas.length === 0}
            >
              <CheckSquare className="mr-2 h-4 w-4" />
              {allSelected ? "Deselect All" : "Select All"}
            </Button>
            <Button
              data-testid="button-add-idea"
              onClick={() => { setNewTargetMonth(effectiveMonth); setAddDialogOpen(true); }}
              variant="outline"
            >
              <Plus className="mr-2 h-4 w-4" />
              Add Idea
            </Button>
          </div>
        </div>

        {months.length > 0 && (
          <MonthTabs months={months} activeMonth={effectiveMonth} onChange={setActiveMonth} />
        )}

        {ideas.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center justify-center py-16 text-center">
              <Inbox className="size-12 text-muted-foreground mb-4" />
              <h3 className="font-semibold text-lg mb-2">No ideas yet</h3>
              <p className="text-muted-foreground mb-4">Upload a transcript on the Ingest page to extract ideas, or add one manually.</p>
              <div className="flex gap-3">
                <Button data-testid="button-go-to-ingest" onClick={() => setLocation("/")}>Go to Ingest</Button>
                <Button data-testid="button-add-idea-empty" variant="outline" onClick={() => { setNewTargetMonth(effectiveMonth); setAddDialogOpen(true); }}>
                  <Plus className="mr-2 h-4 w-4" />
                  Add Idea
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {ideas.map((idea) => (
                <Card 
                  key={idea.id}
                  data-testid={`card-idea-${idea.id}`}
                  className={`
                    group transition-all duration-200 border-l-4
                    ${idea.included 
                      ? "border-l-primary shadow-md bg-card ring-1 ring-border/50" 
                      : "border-l-transparent opacity-60 hover:opacity-100 bg-muted/20 grayscale"}
                  `}
                >
                  <CardHeader
                    className="pb-3 flex flex-row items-start justify-between space-y-0 relative cursor-pointer"
                    onClick={() => toggleMutation.mutate({ id: idea.id, included: !idea.included })}
                  >
                    <div className="space-y-1">
                      <CardTitle className="text-lg leading-tight">{idea.title}</CardTitle>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        data-testid={`button-edit-idea-${idea.id}`}
                        onClick={(e) => { e.stopPropagation(); openEditDialog(idea); }}
                        className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-muted"
                      >
                        <Pencil className="size-3.5 text-muted-foreground" />
                      </button>
                      <button
                        data-testid={`button-delete-idea-${idea.id}`}
                        onClick={(e) => { e.stopPropagation(); handleDeleteIdea(idea.id); }}
                        className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-destructive/10"
                      >
                        <Trash2 className="size-3.5 text-destructive" />
                      </button>
                      <Checkbox 
                        checked={idea.included} 
                        className="mt-1 data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                      />
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {idea.description}
                    </p>
                    {postStyles.length > 0 && (
                      <div className="relative">
                        <select
                          data-testid={`select-post-style-${idea.id}`}
                          value={idea.postStyle ?? ""}
                          onChange={(e) => {
                            e.stopPropagation();
                            const value = e.target.value || null;
                            styleMutation.mutate({ id: idea.id, postStyle: value });
                          }}
                          onClick={(e) => e.stopPropagation()}
                          className="w-full appearance-none rounded-md border border-input bg-background px-3 py-2 pr-8 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
                        >
                          <option value="">Post type...</option>
                          {postStyles.map((style) => (
                            <option key={style.name} value={style.name}>
                              {style.name}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
                      </div>
                    )}
                    <Button
                      data-testid={`button-generate-single-${idea.id}`}
                      size="sm"
                      variant="outline"
                      onClick={(e) => { e.stopPropagation(); generateSingleMutation.mutate(idea.id); }}
                      disabled={generateSingleMutation.isPending || generateMutation.isPending}
                      className="w-full"
                    >
                      {generatingSingleId === idea.id ? (
                        <>
                          <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" />
                          Generating...
                        </>
                      ) : (
                        <>
                          <Sparkles className="mr-2 h-3.5 w-3.5" />
                          Generate Post
                        </>
                      )}
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>

            <div className="flex justify-between items-center pt-8 border-t">
               <div className="text-sm text-muted-foreground">
                 {selectedIds.length} ideas selected
               </div>
               <Button 
                data-testid="button-generate-posts"
                size="lg" 
                onClick={handleGenerate}
                disabled={generateMutation.isPending}
                className="group px-8 text-base h-12"
              >
                {generateMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Generating Drafts...
                  </>
                ) : (
                  <>
                    <Sparkles className="mr-2 h-4 w-4" />
                    Generate Posts
                    <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </>
                )}
              </Button>
            </div>
          </>
        )}
      </div>

      <Dialog open={addDialogOpen} onOpenChange={setAddDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add Content Idea</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="idea-title">Title</Label>
              <Input
                id="idea-title"
                data-testid="input-idea-title"
                placeholder="e.g. Why AI changes everything for small teams"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="idea-description">Description</Label>
              <Textarea
                id="idea-description"
                data-testid="input-idea-description"
                placeholder="A brief summary of the idea..."
                rows={3}
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="idea-target-month">Target Month</Label>
              <div className="relative">
                <input
                  id="idea-target-month"
                  data-testid="input-idea-target-month"
                  type="month"
                  value={newTargetMonth}
                  onChange={(e) => setNewTargetMonth(e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
                />
              </div>
            </div>
            {postStyles.length > 0 && (
              <div className="space-y-2">
                <Label htmlFor="idea-post-style">Post Type</Label>
                <div className="relative">
                  <select
                    id="idea-post-style"
                    data-testid="select-idea-post-style"
                    value={newPostStyle}
                    onChange={(e) => setNewPostStyle(e.target.value)}
                    className="w-full appearance-none rounded-md border border-input bg-background px-3 py-2 pr-8 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
                  >
                    <option value="">Select a post type...</option>
                    {postStyles.map((style) => (
                      <option key={style.name} value={style.name}>
                        {style.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button
              data-testid="button-cancel-add-idea"
              variant="outline"
              onClick={() => setAddDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              data-testid="button-save-idea"
              onClick={handleAddIdea}
              disabled={addIdeaMutation.isPending}
            >
              {addIdeaMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Adding...
                </>
              ) : (
                "Add Idea"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={editDialogOpen} onOpenChange={(open) => { setEditDialogOpen(open); if (!open) setEditingIdea(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Idea</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="edit-idea-title">Title</Label>
              <Input
                id="edit-idea-title"
                data-testid="input-edit-idea-title"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-idea-description">Description</Label>
              <Textarea
                id="edit-idea-description"
                data-testid="input-edit-idea-description"
                rows={3}
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
              />
            </div>
            {postStyles.length > 0 && (
              <div className="space-y-2">
                <Label htmlFor="edit-idea-post-style">Post Type</Label>
                <div className="relative">
                  <select
                    id="edit-idea-post-style"
                    data-testid="select-edit-idea-post-style"
                    value={editPostStyle}
                    onChange={(e) => setEditPostStyle(e.target.value)}
                    className="w-full appearance-none rounded-md border border-input bg-background px-3 py-2 pr-8 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
                  >
                    <option value="">Select a post type...</option>
                    {postStyles.map((style) => (
                      <option key={style.name} value={style.name}>
                        {style.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button
              data-testid="button-cancel-edit-idea"
              variant="outline"
              onClick={() => { setEditDialogOpen(false); setEditingIdea(null); }}
            >
              Cancel
            </Button>
            <Button
              data-testid="button-save-edit-idea"
              onClick={handleEditIdea}
              disabled={editIdeaMutation.isPending}
            >
              {editIdeaMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save Changes"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
