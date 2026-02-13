import { useState } from "react";
import { useLocation } from "wouter";
import Layout from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { UploadCloud, FileText, ArrowRight, Loader2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { mockIntake } from "@/lib/mockData";

export default function Ingest() {
  const [notes, setNotes] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    }
  };

  const handleExtract = () => {
    if (!file && !notes) {
      toast({
        title: "Missing input",
        description: "Please upload a transcript or add notes.",
        variant: "destructive",
      });
      return;
    }

    setIsProcessing(true);
    // Simulate API call
    setTimeout(() => {
      setIsProcessing(false);
      toast({
        title: "Success",
        description: "Transcript processed! Redirecting to ideas...",
      });
      setLocation("/ideas");
    }, 2000);
  };

  return (
    <Layout>
      <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Ingest Content</h1>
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
                onChange={handleFileChange}
              />
              <Button variant="outline" onClick={() => document.getElementById('file-upload')?.click()}>
                {file ? file.name : "Select File"}
              </Button>
            </CardContent>
          </Card>

          <Card className="shadow-sm border-border/60">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileText className="size-5 text-muted-foreground" />
                Context & Notes
              </CardTitle>
              <CardDescription>
                Add any specific focus areas, key themes, or things to avoid for this month's content.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Textarea 
                placeholder="E.g., Focus on the new product launch, avoid mentioning the competitor..." 
                className="min-h-[200px] resize-none focus-visible:ring-1"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </CardContent>
          </Card>
        </div>

        <div className="flex justify-end pt-4">
          <Button 
            size="lg" 
            onClick={handleExtract} 
            disabled={isProcessing}
            className="group px-8 text-base h-12"
          >
            {isProcessing ? (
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
