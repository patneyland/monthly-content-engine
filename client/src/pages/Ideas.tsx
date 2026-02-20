import { useLocation } from "wouter";
import Layout from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Sparkles, ArrowRight, Loader2, Inbox, ChevronDown } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import type { Idea } from "@shared/schema";
import { useBrand } from "@/lib/brandContext";

export default function Ideas() {
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const qc = useQueryClient();
  const { activeBrandId, activeBrand } = useBrand();

  const postStyles = activeBrand?.postStyles ?? [];

  const { data: ideas = [], isLoading } = useQuery<Idea[]>({
    queryKey: ["/api/ideas", activeBrandId],
    queryFn: async () => {
      const res = await fetch(`/api/ideas?brandId=${activeBrandId}`);
      if (!res.ok) throw new Error("Failed to fetch ideas");
      return res.json();
    },
    enabled: !!activeBrandId,
  });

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

  const selectedIds = ideas.filter(i => i.included).map(i => i.id);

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
        </div>

        {ideas.length === 0 ? (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center justify-center py-16 text-center">
              <Inbox className="size-12 text-muted-foreground mb-4" />
              <h3 className="font-semibold text-lg mb-2">No ideas yet</h3>
              <p className="text-muted-foreground mb-4">Upload a transcript on the Ingest page to extract ideas.</p>
              <Button data-testid="button-go-to-ingest" onClick={() => setLocation("/")}>Go to Ingest</Button>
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
                      <Badge variant="secondary" className="mb-2">Extracted</Badge>
                      <CardTitle className="text-lg leading-tight">{idea.title}</CardTitle>
                    </div>
                    <Checkbox 
                      checked={idea.included} 
                      className="mt-1 data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                    />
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
    </Layout>
  );
}
