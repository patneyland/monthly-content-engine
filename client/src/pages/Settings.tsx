import Layout from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { useToast } from "@/hooks/use-toast";
import { Save, CheckCircle2 } from "lucide-react";
import { useState } from "react";

export default function Settings() {
  const { toast } = useToast();
  const [integrationType, setIntegrationType] = useState("zapier");

  const handleSave = () => {
    toast({
      title: "Settings Saved",
      description: "Integration configuration updated successfully.",
    });
  };

  return (
    <Layout>
      <div className="max-w-2xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Settings</h1>
          <p className="text-muted-foreground mt-2 text-lg">Manage your API keys and integrations.</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>LLM Configuration</CardTitle>
            <CardDescription>Connect your OpenAI account for content generation.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>OpenAI API Key</Label>
              <div className="flex gap-2">
                <Input type="password" value="sk-........................" disabled />
                <Button variant="secondary">Change</Button>
              </div>
              <p className="text-xs text-muted-foreground flex items-center gap-1">
                <CheckCircle2 className="size-3 text-green-500" /> Key is valid and connected
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Loomly Integration</CardTitle>
            <CardDescription>Choose how you want to send drafts to Loomly.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <RadioGroup defaultValue="zapier" onValueChange={setIntegrationType} className="grid grid-cols-2 gap-4">
              <div>
                <RadioGroupItem value="zapier" id="zapier" className="peer sr-only" />
                <Label
                  htmlFor="zapier"
                  className="flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary"
                >
                  <span className="mb-2 text-lg font-semibold">Zapier Webhook</span>
                  <span className="text-center text-sm text-muted-foreground">Send JSON payload to a Zapier Catch Hook</span>
                </Label>
              </div>
              <div>
                <RadioGroupItem value="direct" id="direct" className="peer sr-only" />
                <Label
                  htmlFor="direct"
                  className="flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary"
                >
                  <span className="mb-2 text-lg font-semibold">Direct API</span>
                  <span className="text-center text-sm text-muted-foreground">Connect directly to Loomly API (Enterprise)</span>
                </Label>
              </div>
            </RadioGroup>

            {integrationType === "zapier" && (
              <div className="space-y-2 animate-in fade-in slide-in-from-top-2">
                <Label>Zapier Webhook URL</Label>
                <Input placeholder="https://hooks.zapier.com/hooks/catch/..." />
              </div>
            )}

            {integrationType === "direct" && (
              <div className="space-y-4 animate-in fade-in slide-in-from-top-2">
                <div className="space-y-2">
                  <Label>Loomly Base URL</Label>
                  <Input placeholder="https://api.loomly.com/v1" />
                </div>
                <div className="space-y-2">
                  <Label>API Token</Label>
                  <Input type="password" placeholder="loomly_token_..." />
                </div>
              </div>
            )}

            <div className="flex gap-4 pt-2">
               <Button onClick={handleSave} className="flex-1">Save Configuration</Button>
               <Button variant="outline">Test Connection</Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
}
