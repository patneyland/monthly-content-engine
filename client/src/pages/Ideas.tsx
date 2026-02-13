import { useState } from "react";
import { useLocation } from "wouter";
import Layout from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Sparkles, Plus, Trash2, ArrowRight, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { mockIdeas } from "@/lib/mockData";

export default function Ideas() {
  const [ideas, setIdeas] = useState(mockIdeas);
  const [isGenerating, setIsGenerating] = useState(false);
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const toggleInclude = (id: string) => {
    setIdeas(ideas.map(idea => 
      idea.id === id ? { ...idea, included: !idea.included } : idea
    ));
  };

  const handleGenerate = () => {
    const selectedCount = ideas.filter(i => i.included).length;
    if (selectedCount === 0) {
      toast({
        title: "No ideas selected",
        description: "Please select at least one idea to generate posts.",
        variant: "destructive",
      });
      return;
    }

    setIsGenerating(true);
    setTimeout(() => {
      setIsGenerating(false);
      toast({
        title: "Posts Generated",
        description: `Successfully generated drafts for ${selectedCount} ideas.`,
      });
      setLocation("/posts");
    }, 2500);
  };

  return (
    <Layout>
      <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-foreground">Review Ideas</h1>
            <p className="text-muted-foreground mt-2 text-lg">Select the best concepts to turn into LinkedIn posts.</p>
          </div>
          <Button variant="outline" className="gap-2">
            <Plus className="size-4" />
            Add Custom Idea
          </Button>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {ideas.map((idea) => (
            <Card 
              key={idea.id} 
              className={`
                group transition-all duration-200 cursor-pointer border-l-4
                ${idea.included 
                  ? "border-l-primary shadow-md bg-card ring-1 ring-border/50" 
                  : "border-l-transparent opacity-60 hover:opacity-100 bg-muted/20 grayscale"}
              `}
              onClick={() => toggleInclude(idea.id)}
            >
              <CardHeader className="pb-3 flex flex-row items-start justify-between space-y-0 relative">
                <div className="space-y-1">
                  <Badge variant={idea.status === 'new' ? "secondary" : "outline"} className="mb-2">
                    {idea.status === 'new' ? 'New' : 'Extracted'}
                  </Badge>
                  <CardTitle className="text-lg leading-tight">{idea.title}</CardTitle>
                </div>
                <Checkbox 
                  checked={idea.included} 
                  className="mt-1 data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                />
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {idea.description}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="flex justify-between items-center pt-8 border-t">
           <div className="text-sm text-muted-foreground">
             {ideas.filter(i => i.included).length} ideas selected
           </div>
           <Button 
            size="lg" 
            onClick={handleGenerate}
            disabled={isGenerating}
            className="group px-8 text-base h-12"
          >
            {isGenerating ? (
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
      </div>
    </Layout>
  );
}
