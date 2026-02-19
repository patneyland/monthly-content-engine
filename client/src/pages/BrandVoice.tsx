import { useState } from "react";
import Layout from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Plus, X, Save } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { initialBrandVoice } from "@/lib/mockData";

export default function BrandVoice() {
  const [voice, setVoice] = useState(initialBrandVoice);
  const { toast } = useToast();

  const handleSave = () => {
    toast({
      title: "Brand Voice Updated",
      description: "Your brand guidelines have been saved.",
    });
  };

  const removeTone = (toneToRemove: string) => {
    setVoice({ ...voice, tone: voice.tone.filter(t => t !== toneToRemove) });
  };

  const removeStyle = (styleToRemoveName: string) => {
    setVoice({ ...voice, postStyles: voice.postStyles.filter(s => s.name !== styleToRemoveName) });
  };

  return (
    <Layout>
      <div className="max-w-4xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500 pb-10">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-foreground">Brand Voice</h1>
            <p className="text-muted-foreground mt-2 text-lg">Define how the AI should sound when writing your content.</p>
          </div>
          <Button onClick={handleSave} size="lg">
            <Save className="size-4 mr-2" />
            Save Changes
          </Button>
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
                <CardTitle>Mission & Audience</CardTitle>
                <CardDescription>The foundation of your communication strategy.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-2">
                  <Label>Mission Statement</Label>
                  <Textarea 
                    value={voice.mission} 
                    onChange={(e) => setVoice({...voice, mission: e.target.value})}
                    className="min-h-[80px]"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Target Audience</Label>
                  <Textarea 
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
                        <button onClick={() => removeTone(t)} className="ml-2 hover:text-destructive">
                          <X className="size-3" />
                        </button>
                      </Badge>
                    ))}
                    <Button variant="outline" size="sm" className="h-7 text-xs border-dashed">
                      <Plus className="size-3 mr-1" /> Add Tone
                    </Button>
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
                     <Label>Example {i + 1}</Label>
                     <Textarea 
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
                 <Button variant="outline">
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
                      <li key={i} className="text-sm">
                        <Input 
                          value={rule} 
                          className="bg-background/80 border-transparent focus:border-input hover:border-input transition-colors h-8" 
                          onChange={(e) => {
                            const newRules = [...voice.doRules];
                            newRules[i] = e.target.value;
                            setVoice({...voice, doRules: newRules});
                          }}
                        />
                      </li>
                    ))}
                  </ul>
                  <Button variant="ghost" size="sm" className="mt-4 text-green-700 hover:text-green-800 hover:bg-green-100 dark:hover:bg-green-900/20">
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
                      <li key={i} className="text-sm">
                         <Input 
                          value={rule} 
                          className="bg-background/80 border-transparent focus:border-input hover:border-input transition-colors h-8" 
                          onChange={(e) => {
                            const newRules = [...voice.dontRules];
                            newRules[i] = e.target.value;
                            setVoice({...voice, dontRules: newRules});
                          }}
                        />
                      </li>
                    ))}
                  </ul>
                  <Button variant="ghost" size="sm" className="mt-4 text-red-700 hover:text-red-800 hover:bg-red-100 dark:hover:bg-red-900/20">
                    <Plus className="size-3 mr-2" /> Add Rule
                  </Button>
                </CardContent>
              </Card>
            </div>
            
            <Card>
              <CardHeader><CardTitle>Banned Vocabulary</CardTitle></CardHeader>
              <CardContent>
                <div className="p-4 bg-muted rounded-md font-mono text-sm leading-relaxed">
                  {voice.bannedPhrases.join(", ")}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="post-styles" className="space-y-6">
             <div className="flex justify-between items-center mb-4">
                <p className="text-muted-foreground">Define the different formats of content you publish and the AI's goal for each.</p>
                <Button variant="outline" size="sm">
                  <Plus className="size-4 mr-2" /> Add Post Style
                </Button>
             </div>
             
             <div className="grid gap-4">
                {voice.postStyles.map((style, i) => (
                  <Card key={i} className="relative group">
                    <button 
                      onClick={() => removeStyle(style.name)}
                      className="absolute top-4 right-4 text-muted-foreground hover:text-destructive opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <X className="size-4" />
                    </button>
                    <CardContent className="pt-6 space-y-4">
                      <div className="space-y-2">
                        <Label>Style Name</Label>
                        <Input 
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
      </div>
    </Layout>
  );
}
