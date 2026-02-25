import { useState } from "react";
import { useLocation } from "wouter";
import Layout from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ChevronDown, UploadCloud, FileText, ArrowRight, Loader2, PenLine } from "lucide-react";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useBrand } from "@/lib/brandContext";

function getCurrentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

function getMonthOptions() {
  const options: { value: string; label: string }[] = [];
  const now = new Date();
  for (let i = -1; i <= 6; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
    const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const label = d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
    options.push({ value, label });
  }
  return options;
}

export default function Ingest() {
  const [notes, setNotes] = useState("");
  const [transcriptText, setTranscriptText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [targetMonth, setTargetMonth] = useState(getCurrentMonth());
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const qc = useQueryClient();
  const { activeBrandId } = useBrand();

  const extractMutation = useMutation({
    mutationFn: async () => {
      let text = transcriptText;
      if (file && !text) {
        text = await file.text();
      }
      const res = await apiRequest("POST", "/api/extract-ideas", { transcriptText: text, notes, brandVoiceId: activeBrandId, targetMonth });
      return res.json();
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["/api/ideas"] });
      toast({
        title: "Success",
        description: `Extracted ${data.ideas?.length || 0} ideas from your transcript.`,
      });
      setLocation("/ideas");
    },
    onError: (err: Error) => {
      toast({
        title: "Error",
        description: err.message,
        variant: "destructive",
      });
    },
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const f = e.target.files[0];
      setFile(f);
      f.text().then(setTranscriptText);
    }
  };

  const handleExtract = () => {
    if (!file && !transcriptText && !notes) {
      toast({
        title: "Missing input",
        description: "Please upload a transcript or paste text.",
        variant: "destructive",
      });
      return;
    }
    extractMutation.mutate();
  };

  return (
    <Layout>
      <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <div>
          <h1 data-testid="text-page-title" className="text-3xl font-bold tracking-tight text-foreground">Ingest Content</h1>
          <p className="text-muted-foreground mt-2 text-lg">Upload your monthly call transcript to start the engine.</p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <Card className="border-2 border-dashed border-muted bg-muted/10 hover:bg-muted/20 transition-colors shadow-none">
            <CardContent className="flex flex-col items-center justify-center h-64 text-center p-6 space-y-4">
              <div className="size-16 rounded-full bg-primary/5 flex items-center justify-center">
                <UploadCloud className="size-8 text-primary" />
              </div>
              <div className="space-y-2">
                <h3 className="font-semibold text-lg">Upload Transcript</h3>
                <p className="text-sm text-muted-foreground max-w-xs mx-auto">
                  Drag & drop your .txt or .md file here, or click to browse.
                </p>
              </div>
              <input 
                type="file" 
                accept=".txt,.md" 
                className="hidden" 
                id="file-upload"
                data-testid="input-file-upload"
                onChange={handleFileChange}
              />
              <Button data-testid="button-select-file" variant="outline" onClick={() => document.getElementById('file-upload')?.click()}>
                {file ? file.name : "Select File"}
              </Button>
            </CardContent>
          </Card>

          <Card className="shadow-sm border-border/60">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="size-5 text-muted-foreground" />
                Transcript & Notes
              </CardTitle>
              <CardDescription>
                Paste your transcript below, or add context and notes for the AI.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Textarea 
                data-testid="input-transcript"
                placeholder="Paste your call transcript here..." 
                className="min-h-[120px] resize-none focus-visible:ring-1"
                value={transcriptText}
                onChange={(e) => setTranscriptText(e.target.value)}
              />
              <Textarea 
                data-testid="input-notes"
                placeholder="E.g., Focus on the new product launch, avoid mentioning the competitor..." 
                className="min-h-[80px] resize-none focus-visible:ring-1"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-2">
          <Label htmlFor="target-month" className="text-sm font-medium">Target Month</Label>
          <div className="relative w-48">
            <select
              id="target-month"
              data-testid="select-target-month"
              value={targetMonth}
              onChange={(e) => setTargetMonth(e.target.value)}
              className="w-full appearance-none rounded-md border border-input bg-background px-3 py-2 pr-8 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
            >
              {getMonthOptions().map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
            <ChevronDown className="absolute right-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground pointer-events-none" />
          </div>
        </div>

        <div className="flex justify-between items-center pt-4">
          <Button
            data-testid="button-add-ideas-manually"
            variant="outline"
            size="lg"
            onClick={() => setLocation("/ideas")}
            className="group px-6 text-base h-12"
          >
            <PenLine className="mr-2 h-4 w-4" />
            Add Ideas Manually
          </Button>
          <Button 
            data-testid="button-extract-ideas"
            size="lg" 
            onClick={handleExtract} 
            disabled={extractMutation.isPending || !activeBrandId}
            className="group px-8 text-base h-12"
          >
            {extractMutation.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Extracting Ideas...
              </>
            ) : (
              <>
                Extract Ideas
                <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
              </>
            )}
          </Button>
        </div>
      </div>
    </Layout>
  );
}
