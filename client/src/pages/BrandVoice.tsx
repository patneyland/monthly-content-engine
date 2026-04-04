import { useState, useEffect } from "react";
import Layout from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Plus, X, Save, Loader2, Eye, Link2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import type { BrandVoice as BrandVoiceType, IntegrationSettings } from "@shared/schema";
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
    logoUrl: string;
    primaryColor: string;
    overviewText: string;
    writingStyleText: string;
    strictRulesText: string;
    postStyles: { name: string; description: string }[];
  }>({
    name: "",
    logoUrl: "",
    primaryColor: "#000000",
    overviewText: "",
    writingStyleText: "",
    strictRulesText: "",
    postStyles: [],
  });

  useEffect(() => {
    if (serverVoice) {
      setVoice({
        name: serverVoice.name,
        logoUrl: serverVoice.logoUrl || "",
        primaryColor: serverVoice.primaryColor || "#000000",
        overviewText: serverVoice.overviewText || "",
        writingStyleText: serverVoice.writingStyleText || "",
        strictRulesText: serverVoice.strictRulesText || "",
        postStyles: serverVoice.postStyles as { name: string; description: string }[],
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
            <TabsTrigger value="post-styles" className="h-full">Post Types</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Brand Identity</CardTitle>
                <CardDescription>The name, logo, and primary color for this brand/client.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-2">
                  <Label htmlFor="brand-name">Brand Name</Label>
                  <Input
                    id="brand-name"
                    data-testid="input-brand-name"
                    value={voice.name}
                    onChange={(e) => setVoice({...voice, name: e.target.value})}
                    className="max-w-md"
                  />
                </div>

                <div className="flex flex-col md:flex-row gap-6">
                  <div className="flex-1 space-y-2">
                    <Label htmlFor="brand-logo">Logo URL</Label>
                    <Input
                      id="brand-logo"
                      data-testid="input-brand-logo"
                      value={voice.logoUrl}
                      onChange={(e) => setVoice({...voice, logoUrl: e.target.value})}
                      placeholder="https://example.com/logo.png"
                    />
                    {voice.logoUrl && (
                      <div className="mt-2 w-16 h-16 rounded-lg border bg-muted/30 flex items-center justify-center overflow-hidden">
                        <img
                          src={voice.logoUrl}
                          alt="Brand logo preview"
                          className="max-w-full max-h-full object-contain"
                          onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                        />
                      </div>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="brand-color">Primary Color</Label>
                    <div className="flex items-center gap-3">
                      <input
                        id="brand-color"
                        data-testid="input-brand-color"
                        type="color"
                        value={voice.primaryColor}
                        onChange={(e) => setVoice({...voice, primaryColor: e.target.value})}
                        className="w-10 h-10 rounded-md border cursor-pointer p-0.5"
                      />
                      <Input
                        data-testid="input-brand-color-hex"
                        value={voice.primaryColor}
                        onChange={(e) => setVoice({...voice, primaryColor: e.target.value})}
                        className="w-32"
                        placeholder="#000000"
                      />
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Overview</CardTitle>
                <CardDescription>Describe your brand's mission, target audience, and core positioning. Write freely — this is sent directly to the AI as context.</CardDescription>
              </CardHeader>
              <CardContent>
                <Textarea
                  data-testid="input-overview-text"
                  value={voice.overviewText}
                  onChange={(e) => setVoice({...voice, overviewText: e.target.value})}
                  className="min-h-[250px]"
                  placeholder={"Mission: To empower solo founders to build sustainable businesses...\n\nAudience: Early-stage SaaS founders, indie hackers, and creative entrepreneurs..."}
                />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="writing-style" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Writing Style</CardTitle>
                <CardDescription>Describe your tone, voice, and include example posts the AI should emulate. Write freely — include tone adjectives, cadence notes, and paste in example posts.</CardDescription>
              </CardHeader>
              <CardContent>
                <Textarea
                  data-testid="input-writing-style-text"
                  value={voice.writingStyleText}
                  onChange={(e) => setVoice({...voice, writingStyleText: e.target.value})}
                  className="min-h-[350px]"
                  placeholder={"Tone: Professional, Direct, Empathetic\n\nExample Posts:\n---\nI used to think working 80 hours a week was a badge of honor.\n\nI was wrong.\n\nHere's what happened when I cut my hours in half...\n\n---\nThe best marketing strategy isn't ads. It's building a product people actually want.\n\nStop shouting. Start listening."}
                />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="strict-rules" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Strict Rules</CardTitle>
                <CardDescription>List your do's, don'ts, banned phrases, and CTA style. The AI will follow these strictly when generating content.</CardDescription>
              </CardHeader>
              <CardContent>
                <Textarea
                  data-testid="input-strict-rules-text"
                  value={voice.strictRulesText}
                  onChange={(e) => setVoice({...voice, strictRulesText: e.target.value})}
                  className="min-h-[300px]"
                  placeholder={"Do:\n- Use short paragraphs\n- Focus on actionable advice\n- Share personal failures\n\nDon't:\n- No corporate jargon\n- Don't use 'delve' or 'landscape'\n- No clickbait\n\nBanned phrases: Game-changer, Revolutionary, Synergy\n\nCTA style: Ask a specific question related to the reader's experience."}
                />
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
                  <Plus className="size-4 mr-2" /> Add Post Type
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
                        <Label>Post Type</Label>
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

        <BufferChannelCard
          brandId={activeBrandId}
          currentChannelId={serverVoice?.bufferChannelId || ""}
        />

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

function BufferChannelCard({ brandId, currentChannelId }: { brandId: number | null; currentChannelId: string }) {
  const { toast } = useToast();
  const qc = useQueryClient();
  const [selectedChannelId, setSelectedChannelId] = useState(currentChannelId);

  useEffect(() => {
    setSelectedChannelId(currentChannelId);
  }, [currentChannelId]);

  const { data: settings } = useQuery<IntegrationSettings>({
    queryKey: ["/api/settings"],
  });

  const hasBuffer = !!(settings?.bufferAccessToken && settings?.bufferOrganizationId);

  const { data: channels = [], isLoading: channelsLoading, refetch: refetchChannels } = useQuery<{ id: string; name: string; displayName: string; service: string }[]>({
    queryKey: ["/api/buffer/channels", settings?.bufferOrganizationId],
    queryFn: async () => {
      const res = await fetch(`/api/buffer/channels/${settings!.bufferOrganizationId}`);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.message || "Failed to fetch channels");
      }
      return res.json();
    },
    enabled: false,
  });

  const saveChannelMutation = useMutation({
    mutationFn: async () => {
      if (!brandId) throw new Error("No brand selected");
      const res = await apiRequest("PUT", `/api/brand-voice/${brandId}`, { bufferChannelId: selectedChannelId });
      return res.json();
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/brand-voice"] });
      qc.invalidateQueries({ queryKey: ["/api/brands"] });
      toast({ title: "Channel Saved", description: "Buffer channel linked to this brand." });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  if (!hasBuffer) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Link2 className="size-5" /> Buffer Channel</CardTitle>
          <CardDescription>Set up your Buffer access token and organization in Settings first, then come back here to link a channel to this brand.</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const selectedChannel = channels.find(ch => ch.id === selectedChannelId);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Link2 className="size-5" /> Buffer Channel</CardTitle>
        <CardDescription>Select which Buffer channel (LinkedIn profile) this brand publishes to.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {channels.length === 0 && !channelsLoading && (
          <Button
            data-testid="button-load-channels"
            variant="outline"
            onClick={() => refetchChannels()}
          >
            Load Channels
          </Button>
        )}

        {channelsLoading && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            Loading channels...
          </div>
        )}

        {channels.length > 0 && (
          <div className="space-y-2">
            <Label>Channel</Label>
            <select
              data-testid="select-brand-buffer-channel"
              className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              value={selectedChannelId}
              onChange={(e) => setSelectedChannelId(e.target.value)}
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

        {selectedChannelId && selectedChannelId !== currentChannelId && (
          <Button
            data-testid="button-save-brand-channel"
            onClick={() => saveChannelMutation.mutate()}
            disabled={saveChannelMutation.isPending}
          >
            {saveChannelMutation.isPending ? <Loader2 className="size-4 mr-2 animate-spin" /> : <Save className="size-4 mr-2" />}
            Save Channel
          </Button>
        )}

        {currentChannelId && selectedChannelId === currentChannelId && (
          <p className="text-xs text-green-600 flex items-center gap-1">
            <Link2 className="size-3" />
            Connected{selectedChannel ? `: ${selectedChannel.displayName || selectedChannel.name}` : ""}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
