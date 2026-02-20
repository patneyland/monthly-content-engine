import { useState, useEffect } from "react";
import Layout from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Plus, X, Save, Loader2, Eye } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import type { BrandVoice as BrandVoiceType } from "@shared/schema";
import { useBrand } from "@/lib/brandContext";

export default function BrandVoice() {
  const { toast } = useToast();
  const qc = useQueryClient();
  const { activeBrandId } = useBrand();

  const { data: serverVoice, isLoading } = useQuery<BrandVoiceType>({
    queryKey: ["/api/brand-voice", activeBrandId],
    queryFn: async () => {
      const res = await fetch(`/api/brand-voice/${activeBrandId}`);
      if (!res.ok) throw new Error("Failed to fetch brand voice");
      return res.json();
    },
    enabled: !!activeBrandId,
  });

  const [voice, setVoice] = useState<{
    name: string;
    mission: string;
    audience: string;
    tone: string[];
    postStyles: { name: string; description: string }[];
    doRules: string[];
    dontRules: string[];
    bannedPhrases: string[];
    ctaStyle: string;
    hashtagRules: string;
    examples: string[];
  }>({
    name: "",
    mission: "",
    audience: "",
    tone: [],
    postStyles: [],
    doRules: [],
    dontRules: [],
    bannedPhrases: [],
    ctaStyle: "",
    hashtagRules: "",
    examples: [],
  });

  useEffect(() => {
    if (serverVoice) {
      setVoice({
        name: serverVoice.name,
        mission: serverVoice.mission,
        audience: serverVoice.audience,
        tone: serverVoice.tone as string[],
        postStyles: serverVoice.postStyles as { name: string; description: string }[],
        doRules: serverVoice.doRules as string[],
        dontRules: serverVoice.dontRules as string[],
        bannedPhrases: serverVoice.bannedPhrases as string[],
        ctaStyle: serverVoice.ctaStyle,
        hashtagRules: serverVoice.hashtagRules,
        examples: serverVoice.examples as string[],
      });
    }
  }, [serverVoice]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("PUT", `/api/brand-voice/${activeBrandId}`, voice);
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/brand-voice"] });
      qc.invalidateQueries({ queryKey: ["/api/brands"] });
      toast({ title: "Brand Voice Updated", description: "Your brand guidelines have been saved." });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const [brandContextOpen, setBrandContextOpen] = useState(false);
  const [brandContextText, setBrandContextText] = useState("");
  const [brandContextLoading, setBrandContextLoading] = useState(false);

  const [newTone, setNewTone] = useState("");

  const addTone = () => {
    if (newTone.trim()) {
      setVoice({ ...voice, tone: [...voice.tone, newTone.trim()] });
      setNewTone("");
    }
  };

  const removeTone = (t: string) => setVoice({ ...voice, tone: voice.tone.filter(x => x !== t) });
  const removeStyle = (name: string) => setVoice({ ...voice, postStyles: voice.postStyles.filter(s => s.name !== name) });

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
      <div className="max-w-4xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-10">
        <div className="flex items-center justify-between">
          <div>
            <h1 data-testid="text-page-title" className="text-3xl font-bold tracking-tight text-foreground">Brand Voice</h1>
            <p className="text-muted-foreground mt-2 text-lg">Define how the AI should sound when writing content for <strong>{voice.name}</strong>.</p>
          </div>
          <div className="flex gap-2">
            <Button
              data-testid="button-show-brand-context"
              variant="outline"
              size="lg"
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
              Show Brand Context
            </Button>
            <Button data-testid="button-save-brand-voice" onClick={() => saveMutation.mutate()} size="lg" disabled={saveMutation.isPending}>
              {saveMutation.isPending ? <Loader2 className="size-4 mr-2 animate-spin" /> : <Save className="size-4 mr-2" />}
              Save Changes
            </Button>
          </div>
        </div>

        <Tabs defaultValue="overview" className="w-full">
          <TabsList className="grid w-full grid-cols-4 mb-8 h-12">
            <TabsTrigger value="overview" className="h-full">Overview</TabsTrigger>
            <TabsTrigger value="writing-style" className="h-full">Writing Style</TabsTrigger>
            <TabsTrigger value="strict-rules" className="h-full">Strict Rules</TabsTrigger>
            <TabsTrigger value="post-styles" className="h-full">Post Styles</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Brand Name</CardTitle>
                <CardDescription>The name used to identify this brand/client.</CardDescription>
              </CardHeader>
              <CardContent>
                <Input
                  data-testid="input-brand-name"
                  value={voice.name}
                  onChange={(e) => setVoice({...voice, name: e.target.value})}
                  className="max-w-md"
                />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Mission & Audience</CardTitle>
                <CardDescription>The foundation of your communication strategy.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-2">
                  <Label>Mission Statement</Label>
                  <Textarea 
                    data-testid="input-mission"
                    value={voice.mission} 
                    onChange={(e) => setVoice({...voice, mission: e.target.value})}
                    className="min-h-[80px]"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Target Audience</Label>
                  <Textarea 
                    data-testid="input-audience"
                    value={voice.audience} 
                    onChange={(e) => setVoice({...voice, audience: e.target.value})}
                    className="min-h-[80px]"
                  />
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="writing-style" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Tone & Voice</CardTitle>
                <CardDescription>How you sound to your audience.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-2">
                  <Label>Tone Adjectives</Label>
                  <div className="flex flex-wrap gap-2 mb-2">
                    {voice.tone.map(t => (
                      <Badge key={t} variant="secondary" className="px-3 py-1 text-sm font-normal">
                        {t}
                        <button data-testid={`button-remove-tone-${t}`} onClick={() => removeTone(t)} className="ml-2 hover:text-destructive">
                          <X className="size-3" />
                        </button>
                      </Badge>
                    ))}
                    <div className="flex items-center gap-1">
                      <Input
                        data-testid="input-new-tone"
                        value={newTone}
                        onChange={(e) => setNewTone(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && addTone()}
                        placeholder="Add tone..."
                        className="h-7 w-28 text-xs"
                      />
                      <Button data-testid="button-add-tone" variant="outline" size="sm" className="h-7 text-xs" onClick={addTone}>
                        <Plus className="size-3 mr-1" /> Add
                      </Button>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
               <CardHeader>
                 <CardTitle>Example Posts</CardTitle>
                 <CardDescription>The AI uses these as "few-shot" examples to learn your writing cadence.</CardDescription>
               </CardHeader>
               <CardContent className="space-y-6">
                 {voice.examples.map((ex, i) => (
                   <div key={i} className="space-y-2">
                     <div className="flex items-center justify-between">
                       <Label>Example {i + 1}</Label>
                       <button
                         data-testid={`button-remove-example-${i}`}
                         onClick={() => setVoice({ ...voice, examples: voice.examples.filter((_, idx) => idx !== i) })}
                         className="text-muted-foreground hover:text-destructive"
                       >
                         <X className="size-4" />
                       </button>
                     </div>
                     <Textarea 
                       data-testid={`input-example-${i}`}
                       value={ex} 
                       className="min-h-[150px] font-mono text-sm"
                       onChange={(e) => {
                         const newEx = [...voice.examples];
                         newEx[i] = e.target.value;
                         setVoice({...voice, examples: newEx});
                       }}
                     />
                   </div>
                 ))}
                 <Button
                   data-testid="button-add-example"
                   variant="outline"
                   onClick={() => setVoice({ ...voice, examples: [...voice.examples, ""] })}
                 >
                   <Plus className="size-4 mr-2" /> Add Another Example
                 </Button>
               </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="strict-rules" className="space-y-6">
            <div className="grid md:grid-cols-2 gap-6">
              <Card className="border-green-500/20 bg-green-500/5">
                <CardHeader>
                  <CardTitle className="text-green-700 dark:text-green-400">Do Rules</CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="list-disc pl-4 space-y-2">
                    {voice.doRules.map((rule, i) => (
                      <li key={i} className="text-sm flex items-center gap-1">
                        <Input 
                          data-testid={`input-do-rule-${i}`}
                          value={rule} 
                          className="bg-background/80 border-transparent focus:border-input hover:border-input transition-colors h-8 flex-1" 
                          onChange={(e) => {
                            const newRules = [...voice.doRules];
                            newRules[i] = e.target.value;
                            setVoice({...voice, doRules: newRules});
                          }}
                        />
                        <button data-testid={`button-remove-do-rule-${i}`} onClick={() => setVoice({ ...voice, doRules: voice.doRules.filter((_, idx) => idx !== i) })} className="text-muted-foreground hover:text-destructive shrink-0">
                          <X className="size-3" />
                        </button>
                      </li>
                    ))}
                  </ul>
                  <Button
                    data-testid="button-add-do-rule"
                    variant="ghost" size="sm"
                    className="mt-4 text-green-700 hover:text-green-800 hover:bg-green-100 dark:hover:bg-green-900/20"
                    onClick={() => setVoice({ ...voice, doRules: [...voice.doRules, ""] })}
                  >
                    <Plus className="size-3 mr-2" /> Add Rule
                  </Button>
                </CardContent>
              </Card>

              <Card className="border-red-500/20 bg-red-500/5">
                <CardHeader>
                  <CardTitle className="text-red-700 dark:text-red-400">Don't Rules</CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="list-disc pl-4 space-y-2">
                    {voice.dontRules.map((rule, i) => (
                      <li key={i} className="text-sm flex items-center gap-1">
                         <Input 
                          data-testid={`input-dont-rule-${i}`}
                          value={rule} 
                          className="bg-background/80 border-transparent focus:border-input hover:border-input transition-colors h-8 flex-1" 
                          onChange={(e) => {
                            const newRules = [...voice.dontRules];
                            newRules[i] = e.target.value;
                            setVoice({...voice, dontRules: newRules});
                          }}
                        />
                        <button data-testid={`button-remove-dont-rule-${i}`} onClick={() => setVoice({ ...voice, dontRules: voice.dontRules.filter((_, idx) => idx !== i) })} className="text-muted-foreground hover:text-destructive shrink-0">
                          <X className="size-3" />
                        </button>
                      </li>
                    ))}
                  </ul>
                  <Button
                    data-testid="button-add-dont-rule"
                    variant="ghost" size="sm"
                    className="mt-4 text-red-700 hover:text-red-800 hover:bg-red-100 dark:hover:bg-red-900/20"
                    onClick={() => setVoice({ ...voice, dontRules: [...voice.dontRules, ""] })}
                  >
                    <Plus className="size-3 mr-2" /> Add Rule
                  </Button>
                </CardContent>
              </Card>
            </div>
            
            <Card>
              <CardHeader>
                <CardTitle>Banned Vocabulary</CardTitle>
                <CardDescription>Add words or phrases the AI should never use.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  {voice.bannedPhrases.map((phrase, i) => (
                    <Badge key={i} variant="destructive" className="px-3 py-1 text-sm font-normal">
                      {phrase}
                      <button data-testid={`button-remove-banned-${i}`} onClick={() => setVoice({ ...voice, bannedPhrases: voice.bannedPhrases.filter((_, idx) => idx !== i) })} className="ml-2">
                        <X className="size-3" />
                      </button>
                    </Badge>
                  ))}
                </div>
                <div className="flex gap-2">
                  <Input
                    data-testid="input-banned-phrase"
                    placeholder="Add banned phrase..."
                    className="flex-1"
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && (e.target as HTMLInputElement).value.trim()) {
                        setVoice({ ...voice, bannedPhrases: [...voice.bannedPhrases, (e.target as HTMLInputElement).value.trim()] });
                        (e.target as HTMLInputElement).value = "";
                      }
                    }}
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>CTA & Hashtag Rules</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>CTA Style</Label>
                  <Input data-testid="input-cta-style" value={voice.ctaStyle} onChange={(e) => setVoice({ ...voice, ctaStyle: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label>Hashtag Rules</Label>
                  <Input data-testid="input-hashtag-rules" value={voice.hashtagRules} onChange={(e) => setVoice({ ...voice, hashtagRules: e.target.value })} />
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="post-styles" className="space-y-6">
             <div className="flex justify-between items-center mb-4">
                <p className="text-muted-foreground">Define the different formats of content you publish and the AI's goal for each.</p>
                <Button
                  data-testid="button-add-post-style"
                  variant="outline" size="sm"
                  onClick={() => setVoice({ ...voice, postStyles: [...voice.postStyles, { name: "", description: "" }] })}
                >
                  <Plus className="size-4 mr-2" /> Add Post Style
                </Button>
             </div>
             
             <div className="grid gap-4">
                {voice.postStyles.map((style, i) => (
                  <Card key={i} className="relative group">
                    <button 
                      data-testid={`button-remove-style-${i}`}
                      onClick={() => removeStyle(style.name)}
                      className="absolute top-4 right-4 text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <X className="size-4" />
                    </button>
                    <CardContent className="pt-6 space-y-4">
                      <div className="space-y-2">
                        <Label>Style Name</Label>
                        <Input 
                          data-testid={`input-style-name-${i}`}
                          value={style.name} 
                          onChange={(e) => {
                            const newStyles = [...voice.postStyles];
                            newStyles[i] = { ...newStyles[i], name: e.target.value };
                            setVoice({...voice, postStyles: newStyles});
                          }}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Detailed Definition & Instructions</Label>
                        <Textarea 
                          data-testid={`input-style-desc-${i}`}
                          value={style.description} 
                          className="min-h-[100px]"
                          onChange={(e) => {
                            const newStyles = [...voice.postStyles];
                            newStyles[i] = { ...newStyles[i], description: e.target.value };
                            setVoice({...voice, postStyles: newStyles});
                          }}
                          placeholder="Explain what this post type is, its goal, and how it should be structured..."
                        />
                      </div>
                    </CardContent>
                  </Card>
                ))}
             </div>
          </TabsContent>

        </Tabs>

        <Dialog open={brandContextOpen} onOpenChange={setBrandContextOpen}>
          <DialogContent className="sm:max-w-2xl">
            <DialogHeader>
              <DialogTitle>Brand Context Preview — {voice.name}</DialogTitle>
            </DialogHeader>
            <pre
              data-testid="text-brand-context-preview"
              className="whitespace-pre-wrap font-mono text-xs leading-relaxed bg-muted/50 rounded-lg p-4 max-h-[400px] overflow-y-auto"
            >
              {brandContextText}
            </pre>
          </DialogContent>
        </Dialog>
      </div>
    </Layout>
  );
}
