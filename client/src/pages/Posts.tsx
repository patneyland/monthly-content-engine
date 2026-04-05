import Layout from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { 
  RefreshCw, 
  Save, 
  Image as ImageIcon, 
  CheckCircle2, 
  Clock,
  Type,
  Loader2,
  Inbox,
  Trash2,
  Pencil,
  Layers,
  Copy,
  Check,
  Send,
  Tag,
  User
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import type { PostDraft, BrandVoice, Idea, IntegrationSettings } from "@shared/schema";
import { useState, useEffect } from "react";
import { useBrand } from "@/lib/brandContext";
import MonthTabs from "@/components/MonthTabs";

type PostDraftWithMonth = PostDraft & { targetMonth: string };

export default function Posts() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const { activeBrandId, activeBrand } = useBrand();

  type IdeaWithMonth = Idea & { targetMonth: string };

  const { data: allPosts = [], isLoading } = useQuery<PostDraftWithMonth[]>({
    queryKey: ["/api/posts", activeBrandId],
    queryFn: async () => {
      const res = await fetch(`/api/posts?brandId=${activeBrandId}`);
      if (!res.ok) throw new Error("Failed to fetch posts");
      return res.json();
    },
    enabled: !!activeBrandId,
  });

  const { data: allIdeas = [] } = useQuery<IdeaWithMonth[]>({
    queryKey: ["/api/ideas", activeBrandId],
    queryFn: async () => {
      const res = await fetch(`/api/ideas?brandId=${activeBrandId}`);
      if (!res.ok) throw new Error("Failed to fetch ideas");
      return res.json();
    },
    enabled: !!activeBrandId,
  });

  const { data: integrationSettings } = useQuery<IntegrationSettings>({
    queryKey: ["/api/settings"],
  });

  const postStyles = (activeBrand?.postStyles as { name: string; description: string }[]) || [];

  const [activeMonth, setActiveMonth] = useState<string>("");
  const [selectedPostId, setSelectedPostId] = useState<number | null>(null);
  const [editDraftText, setEditDraftText] = useState<string>("");

  const ideaMonths = allIdeas.map(i => i.targetMonth).filter(Boolean);
  const postMonths = allPosts.map(p => p.targetMonth).filter(Boolean);
  const months = [...new Set([...ideaMonths, ...postMonths])];
  const sortedMonths = [...months].sort((a, b) => b.localeCompare(a));
  const effectiveMonth = activeMonth && months.includes(activeMonth) ? activeMonth : (sortedMonths[0] || "");
  const posts = effectiveMonth ? allPosts.filter(p => p.targetMonth === effectiveMonth) : allPosts;

  useEffect(() => {
    if (effectiveMonth && effectiveMonth !== activeMonth) {
      setActiveMonth(effectiveMonth);
    }
  }, [effectiveMonth]);
  const [editState, setEditState] = useState<{
    caption: string;
    instructions: string;
    style: string;
  }>({ caption: "", instructions: "", style: "" });
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [publishDialogOpen, setPublishDialogOpen] = useState(false);
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [selectedAssigneeId, setSelectedAssigneeId] = useState<string>("");

  type BufferTag = { id: string; name: string; color: string };
  type BufferMember = { id: string; email: string; avatar: string };

  const { data: bufferTags = [] } = useQuery<BufferTag[]>({
    queryKey: ["/api/buffer/tags"],
    queryFn: async () => {
      const res = await fetch("/api/buffer/tags");
      if (!res.ok) return [];
      return res.json();
    },
    enabled: publishDialogOpen && !!integrationSettings?.bufferAccessToken,
  });

  const { data: bufferMembers = [] } = useQuery<BufferMember[]>({
    queryKey: ["/api/buffer/members"],
    queryFn: async () => {
      const res = await fetch("/api/buffer/members");
      if (!res.ok) return [];
      return res.json();
    },
    enabled: publishDialogOpen && !!integrationSettings?.bufferAccessToken,
  });

  const selectedPost = posts.find(p => p.id === selectedPostId);

  useEffect(() => {
    if (posts.length > 0 && (!selectedPostId || !posts.find(p => p.id === selectedPostId))) {
      setSelectedPostId(posts[0].id);
    } else if (posts.length === 0) {
      setSelectedPostId(null);
    }
  }, [posts, selectedPostId]);

  useEffect(() => {
    if (selectedPost) {
      setEditState({
        caption: selectedPost.caption,
        instructions: selectedPost.instructions,
        style: selectedPost.style,
      });
    }
  }, [selectedPost?.id]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!selectedPostId) return;
      const res = await apiRequest("PATCH", `/api/posts/${selectedPostId}`, editState);
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/posts"] });
      toast({ title: "Draft Saved", description: "Your changes have been saved." });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/posts/${id}`);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/posts"] });
      setSelectedPostId(null);
      toast({ title: "Deleted", description: "Draft has been deleted." });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const regenMutation = useMutation({
    mutationFn: async () => {
      if (!selectedPostId) {
        throw new Error("Please select a post first.");
      }
      await apiRequest("PATCH", `/api/posts/${selectedPostId}`, editState);
      const res = await apiRequest("POST", `/api/posts/${selectedPostId}/regenerate`, { brandVoiceId: activeBrandId });
      return res.json();
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["/api/posts"] });
      if (data) {
        setEditState({
          caption: data.caption,
          instructions: editState.instructions,
          style: editState.style,
        });
      }
      toast({ title: "Regenerated", description: "A new draft has been generated." });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const editDraftMutation = useMutation({
    mutationFn: async () => {
      if (!selectedPostId || !editDraftText.trim()) {
        throw new Error("Please select a post and enter edit instructions.");
      }
      await apiRequest("PATCH", `/api/posts/${selectedPostId}`, editState);
      const res = await apiRequest("POST", `/api/posts/${selectedPostId}/edit-draft`, {
        brandVoiceId: activeBrandId,
        editInstructions: editDraftText.trim(),
      });
      return res.json();
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["/api/posts"] });
      if (data) {
        setEditState({
          caption: data.caption,
          instructions: editState.instructions,
          style: editState.style,
        });
      }
      setEditDraftText("");
      toast({ title: "Draft edited", description: "Your changes have been applied." });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const carouselMutation = useMutation({
    mutationFn: async () => {
      if (!selectedPostId) throw new Error("Please select a post first.");
      await saveMutation.mutateAsync();
      const res = await apiRequest("POST", `/api/posts/${selectedPostId}/carousel`, { brandVoiceId: activeBrandId });
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/posts"] });
      toast({ title: "Carousel Generated", description: "Carousel slide text has been generated." });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const publishMutation = useMutation({
    mutationFn: async () => {
      if (!selectedPostId) throw new Error("Please select a post first.");
      await saveMutation.mutateAsync();
      const body: { tagIds?: string[]; assignedToId?: string } = {};
      if (selectedTagIds.length > 0) body.tagIds = selectedTagIds;
      if (selectedAssigneeId && selectedAssigneeId !== "none") body.assignedToId = selectedAssigneeId;
      const res = await apiRequest("POST", `/api/buffer/publish/${selectedPostId}`, body);
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/posts"] });
      setPublishDialogOpen(false);
      setSelectedTagIds([]);
      setSelectedAssigneeId("");
      toast({ title: "Sent to Buffer", description: "Post has been saved as a draft in Buffer." });
    },
    onError: (err: Error) => {
      toast({ title: "Publish Error", description: err.message, variant: "destructive" });
    },
  });

  const handleCopyHeading = (text: string, index: number) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  if (isLoading) {
    return (
      <Layout fullWidth>
        <div className="flex items-center justify-center h-64">
          <Loader2 className="size-8 animate-spin text-muted-foreground" />
        </div>
      </Layout>
    );
  }

  if (months.length === 0 && posts.length === 0) {
    return (
      <Layout fullWidth>
        <div className="flex flex-col items-center justify-center h-[calc(100vh-12rem)] text-center">
          <Inbox className="size-12 text-muted-foreground mb-4" />
          <h3 className="font-semibold text-lg mb-2">No post drafts yet</h3>
          <p className="text-muted-foreground">Generate posts from your ideas to see them here.</p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout fullWidth>
      <div className="h-full flex flex-col md:flex-row gap-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
        
        <div className="w-full md:w-64 flex flex-col gap-4 shrink-0">
          {months.length > 0 && (
            <MonthTabs months={months} activeMonth={effectiveMonth} onChange={setActiveMonth} />
          )}
          <div className="flex items-center justify-between px-1">
            <h2 className="font-semibold text-lg">Drafts</h2>
            <Badge variant="outline" className="text-xs font-normal">
              {posts.length} posts
            </Badge>
          </div>
          
          <ScrollArea className="flex-1 -mx-2 px-2">
            <div className="space-y-3 pb-4">
              {posts.length === 0 && (
                <div className="text-center py-8 text-muted-foreground text-sm">
                  <p>No drafts for this month.</p>
                  <p className="text-xs mt-1">Generate posts from your ideas.</p>
                </div>
              )}
              {posts.map((post) => (
                <div
                  key={post.id}
                  data-testid={`card-post-${post.id}`}
                  onClick={() => setSelectedPostId(post.id)}
                  className={cn(
                    "p-4 rounded-lg border cursor-pointer transition-all duration-200 space-y-3 relative group hover:shadow-md",
                    selectedPostId === post.id
                      ? "bg-card border-primary ring-1 ring-primary/20 shadow-md"
                      : "bg-card/50 border-border hover:border-primary/50"
                  )}
                >
                  <div className="flex justify-between items-start gap-2">
                    <h3 className="font-medium text-sm line-clamp-1 leading-tight">
                      {post.title}
                    </h3>
                    {post.status === 'SENT' ? (
                      <CheckCircle2 className="size-3.5 text-green-500 shrink-0" />
                    ) : (
                      <Clock className="size-3.5 text-muted-foreground shrink-0" />
                    )}
                  </div>
                  
                  <p className="text-[10px] text-muted-foreground line-clamp-2">
                    {post.caption}
                  </p>
                  
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="secondary" className="text-[10px] px-1.5 h-5">
                      {post.status}
                    </Badge>
                    <span className="text-[10px] text-muted-foreground">
                      {new Date(post.updatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        </div>

        <div className="flex-1 flex flex-col bg-card rounded-xl border shadow-sm overflow-hidden h-full">
          {selectedPost ? (
            <>
              <div className="h-16 border-b flex items-center justify-between px-6 shrink-0 bg-muted/10">
                <div className="flex items-center gap-3">
                  <div className="font-semibold text-lg truncate max-w-xs">{selectedPost.title}</div>
                  <Badge variant={selectedPost.status === 'SENT' ? "default" : "outline"} className={cn(selectedPost.status === 'SENT' && "bg-green-600 hover:bg-green-700 border-transparent")}>
                    {selectedPost.status}
                  </Badge>
                </div>
                <div className="flex items-center gap-2">
                  <Button data-testid="button-delete-post" variant="ghost" size="sm" className="text-destructive hover:text-destructive hover:bg-destructive/10" onClick={() => deleteMutation.mutate(selectedPost.id)} disabled={deleteMutation.isPending}>
                    {deleteMutation.isPending ? <Loader2 className="size-4 mr-2 animate-spin" /> : <Trash2 className="size-4 mr-2" />}
                    Delete
                  </Button>
                  <Button data-testid="button-save-post" variant="ghost" size="sm" onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
                    {saveMutation.isPending ? <Loader2 className="size-4 mr-2 animate-spin" /> : <Save className="size-4 mr-2" />}
                    Save
                  </Button>
                </div>
              </div>

              <div className="flex-1 overflow-hidden flex flex-col md:flex-row">
                <div className="flex-1 border-r flex flex-col p-6 gap-6 overflow-y-auto">
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Idea Instructions</label>
                    <Textarea 
                      data-testid="input-instructions"
                      className="min-h-[80px] text-sm p-3 border-muted focus-visible:ring-1 resize-none bg-muted/20 shadow-inner"
                      value={editState.instructions} 
                      placeholder="Context for the AI to generate this post..."
                      onChange={(e) => setEditState({ ...editState, instructions: e.target.value })}
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Caption</label>
                    <Textarea 
                      data-testid="input-caption"
                      className="min-h-[300px] text-base leading-relaxed p-4 border-muted focus-visible:ring-1 resize-none bg-background/50 shadow-inner"
                      value={editState.caption}
                      onChange={(e) => setEditState({ ...editState, caption: e.target.value })}
                    />
                    <div className="flex justify-end text-xs text-muted-foreground">
                      {editState.caption.length} chars
                    </div>
                  </div>

                  {(selectedPost.artworkOptions as { heading: string; subtitle: string }[])?.length > 0 && (
                    <div className="space-y-3">
                      <label className="text-sm font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                        <ImageIcon className="size-3" /> Artwork Text Options
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {(selectedPost.artworkOptions as { heading: string; subtitle: string }[]).map((opt, i) => (
                          <div
                            key={i}
                            data-testid={`tile-artwork-option-${i}`}
                            className="group relative bg-card border rounded-lg p-4 hover:border-primary/50 hover:shadow-sm transition-all"
                          >
                            <button
                              data-testid={`button-copy-artwork-${i}`}
                              className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-muted"
                              onClick={() => handleCopyHeading(`${opt.heading}\n${opt.subtitle}`, i)}
                            >
                              {copiedIndex === i ? <Check className="size-3 text-green-500" /> : <Copy className="size-3 text-muted-foreground" />}
                            </button>
                            <div className="font-semibold text-sm leading-tight">{opt.heading}</div>
                            <div className="text-xs text-muted-foreground mt-1">{opt.subtitle}</div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {(selectedPost.carouselSlides as { heading: string; body: string }[])?.length > 0 && (
                    <div className="space-y-3">
                      <label className="text-sm font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                        <Layers className="size-3" /> Carousel Slides
                      </label>
                      <div className="space-y-2">
                        {(selectedPost.carouselSlides as { heading: string; body: string }[]).map((slide, i) => (
                          <div
                            key={i}
                            data-testid={`tile-carousel-slide-${i}`}
                            className="bg-card border rounded-lg p-4 flex gap-3 items-start"
                          >
                            <div className="bg-primary/10 text-primary font-semibold text-xs rounded-full size-6 flex items-center justify-center shrink-0 mt-0.5">
                              {i + 1}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="font-semibold text-sm leading-tight">{slide.heading}</div>
                              <div className="text-xs text-muted-foreground mt-1 leading-relaxed">{slide.body}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="w-72 bg-muted/5 p-6 space-y-6 overflow-y-auto shrink-0">
                  <div className="space-y-3">
                    <label className="text-sm font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                      <Type className="size-3" /> Post Type
                    </label>
                    <Select 
                      value={editState.style} 
                      onValueChange={(val) => setEditState({ ...editState, style: val })}
                    >
                      <SelectTrigger data-testid="select-post-style" className="w-full bg-card">
                        <SelectValue placeholder="Select style" />
                      </SelectTrigger>
                      <SelectContent>
                        {postStyles.filter((style) => style.name).map((style) => (
                          <SelectItem key={style.name} value={style.name}>
                            {style.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div className="pt-4 space-y-2">
                     <Textarea
                       data-testid="input-edit-draft"
                       placeholder="Describe the changes you want…"
                       value={editDraftText}
                       onChange={(e) => setEditDraftText(e.target.value)}
                       className="text-xs min-h-[60px] resize-none"
                       rows={2}
                     />
                     <Button
                       data-testid="button-edit-draft"
                       variant="outline"
                       className="w-full text-xs h-9 border-dashed text-muted-foreground hover:text-foreground"
                       onClick={() => editDraftMutation.mutate()}
                       disabled={editDraftMutation.isPending || !editDraftText.trim()}
                     >
                       {editDraftMutation.isPending ? (
                         <Loader2 className="size-3 mr-2 animate-spin" />
                       ) : (
                         <Pencil className="size-3 mr-2" />
                       )}
                       Edit Draft
                     </Button>
                     <Button
                       data-testid="button-regenerate"
                       variant="outline"
                       className="w-full text-xs h-9 border-dashed text-muted-foreground hover:text-foreground"
                       onClick={() => regenMutation.mutate()}
                       disabled={regenMutation.isPending}
                     >
                       {regenMutation.isPending ? (
                         <Loader2 className="size-3 mr-2 animate-spin" />
                       ) : (
                         <RefreshCw className="size-3 mr-2" />
                       )}
                       Regenerate Draft
                     </Button>
                     <Separator className="my-2" />
                     <Button
                       data-testid="button-generate-carousel"
                       variant="outline"
                       className="w-full text-xs h-9 border-dashed text-muted-foreground hover:text-foreground"
                       onClick={() => carouselMutation.mutate()}
                       disabled={carouselMutation.isPending || !editState.caption.trim()}
                     >
                       {carouselMutation.isPending ? (
                         <Loader2 className="size-3 mr-2 animate-spin" />
                       ) : (
                         <Layers className="size-3 mr-2" />
                       )}
                       Generate Carousel Text
                     </Button>
                     <Separator className="my-2" />
                     <Button
                       data-testid="button-publish-buffer"
                       variant="default"
                       className="w-full text-xs h-9"
                       onClick={() => {
                         if (!integrationSettings?.bufferAccessToken) {
                           toast({ title: "Buffer Not Connected", description: "Add your Buffer access token in Settings first.", variant: "destructive" });
                           return;
                         }
                         if (!activeBrand?.bufferChannelId) {
                           toast({ title: "No Channel Selected", description: "Select a Buffer channel for this brand on the Brand Voice page.", variant: "destructive" });
                           return;
                         }
                         setSelectedTagIds([]);
                         setSelectedAssigneeId("");
                         setPublishDialogOpen(true);
                       }}
                       disabled={publishMutation.isPending || !editState.caption.trim() || selectedPost?.status === 'SENT'}
                     >
                       {publishMutation.isPending ? (
                         <Loader2 className="size-3 mr-2 animate-spin" />
                       ) : (
                         <Send className="size-3 mr-2" />
                       )}
                       {selectedPost?.status === 'SENT' ? 'Sent to Buffer' : 'Send to Buffer Drafts'}
                     </Button>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-muted-foreground">
              Select a draft to start editing
            </div>
          )}
        </div>
      </div>

      <Dialog open={publishDialogOpen} onOpenChange={setPublishDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Send className="size-4" />
              Send to Buffer
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-6 pt-2">
            <div className="space-y-3">
              <label className="text-sm font-medium flex items-center gap-2">
                <Tag className="size-3.5" />
                Tags
              </label>
              {bufferTags.length > 0 ? (
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {bufferTags.map((tag) => (
                    <label
                      key={tag.id}
                      data-testid={`checkbox-tag-${tag.id}`}
                      className="flex items-center gap-3 p-2 rounded-md hover:bg-muted/50 cursor-pointer transition-colors"
                    >
                      <Checkbox
                        checked={selectedTagIds.includes(tag.id)}
                        onCheckedChange={(checked) => {
                          setSelectedTagIds(prev =>
                            checked
                              ? [...prev, tag.id]
                              : prev.filter(id => id !== tag.id)
                          );
                        }}
                      />
                      <div className="flex items-center gap-2">
                        {tag.color && (
                          <div
                            className="size-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: tag.color }}
                          />
                        )}
                        <span className="text-sm">{tag.name}</span>
                      </div>
                    </label>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">No tags available in your Buffer organization.</p>
              )}
            </div>

            <Separator />

            <div className="space-y-3">
              <label className="text-sm font-medium flex items-center gap-2">
                <User className="size-3.5" />
                Assign To
              </label>
              {bufferMembers.length > 0 ? (
                <Select value={selectedAssigneeId} onValueChange={setSelectedAssigneeId}>
                  <SelectTrigger data-testid="select-assignee" className="w-full">
                    <SelectValue placeholder="No one (optional)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No one</SelectItem>
                    {bufferMembers.map((member) => (
                      <SelectItem key={member.id} value={member.id}>
                        {member.email}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <p className="text-xs text-muted-foreground">No team members found in your Buffer organization.</p>
              )}
            </div>

            <div className="flex gap-3 pt-2">
              <Button
                data-testid="button-cancel-publish"
                variant="outline"
                className="flex-1"
                onClick={() => setPublishDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button
                data-testid="button-confirm-publish"
                className="flex-1"
                onClick={() => publishMutation.mutate()}
                disabled={publishMutation.isPending}
              >
                {publishMutation.isPending ? (
                  <Loader2 className="size-4 mr-2 animate-spin" />
                ) : (
                  <Send className="size-4 mr-2" />
                )}
                Send to Buffer
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
