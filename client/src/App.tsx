import { Switch, Route, Redirect } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { BrandProvider } from "@/lib/brandContext";
import NotFound from "@/pages/not-found";

import Ingest from "@/pages/Ingest";
import Ideas from "@/pages/Ideas";
import Posts from "@/pages/Posts";
import BrandVoice from "@/pages/BrandVoice";
import Settings from "@/pages/Settings";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Ingest} />
      <Route path="/ideas" component={Ideas} />
      <Route path="/posts" component={Posts} />
      <Route path="/brand-voice" component={BrandVoice} />
      <Route path="/settings" component={Settings} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <BrandProvider>
          <Toaster />
          <Router />
        </BrandProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
