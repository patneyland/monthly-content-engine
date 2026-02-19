import { useState } from "react";
import Layout from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Send, 
  RefreshCw, 
  Save, 
  Image as ImageIcon, 
  Hash, 
  CheckCircle2, 
  Clock,
  MoreVertical,
  Plus,
  Type
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { mockPosts, initialBrandVoice } from "@/lib/mockData";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function Posts() {
  const [posts, setPosts] = useState(mockPosts);
  const [selectedPostId, setSelectedPostId] = useState(mockPosts[0].id);
  const { toast } = useToast();

  const selectedPost = posts.find(p => p.id === selectedPostId);

  const handleSave = () => {
    toast({
      title: "Draft Saved",
      description: "Your changes have been saved locally.",
    });
  };

  const handleSendToLoomly = () => {
    toast({
      title: "Sent to Loomly",
      description: "Draft created successfully in Loomly.",
    });
    setPosts(posts.map(p => p.id === selectedPostId ? { ...p, status: 'SENT' } : p));
  };

  return (
    <Layout>
      <div className="h-[calc(100vh-8rem)] flex flex-col md:flex-row gap-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
        
        {/* Left Panel: Post List */}
        <div className="w-full md:w-64 flex flex-col gap-4 shrink-0">
          <div className="flex items-center justify-between px-1">
            <h2 className="font-semibold text-lg">Drafts</h2>
            <Badge variant="outline" className="text-xs font-normal">
              {posts.length} posts
            </Badge>
          </div>
          
          <ScrollArea className="flex-1 -mx-2 px-2">
            <div className="space-y-3 pb-4">
              {posts.map((post) => (
                <div
                  key={post.id}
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
                  
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="text-[10px] px-1.5 h-5">
                      {post.status}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        </div>

        {/* Right Panel: Editor */}
        <div className="flex-1 flex flex-col bg-card rounded-xl border shadow-sm overflow-hidden h-full">
          {selectedPost ? (
            <>
              {/* Editor Header */}
              <div className="h-16 border-b flex items-center justify-between px-6 shrink-0 bg-muted/10">
                <div className="flex items-center gap-3">
                  <div className="font-semibold text-lg truncate max-w-xs">{selectedPost.title}</div>
                  <Badge variant={selectedPost.status === 'SENT' ? "default" : "outline"} className={cn(selectedPost.status === 'SENT' && "bg-green-600 hover:bg-green-700 border-transparent")}>
                    {selectedPost.status}
                  </Badge>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="ghost" size="sm" onClick={handleSave}>
                    <Save className="size-4 mr-2" />
                    Save
                  </Button>
                  <Button size="sm" onClick={handleSendToLoomly} disabled={selectedPost.status === 'SENT'}>
                    <Send className="size-4 mr-2" />
                    Send to Loomly
                  </Button>
                </div>
              </div>

              {/* Editor Content */}
              <div className="flex-1 overflow-hidden flex flex-col md:flex-row">
                {/* Main Text Editor */}
                <div className="flex-1 border-r flex flex-col p-6 gap-6 overflow-y-auto">
                  <div className="space-y-2">
                    <label className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Idea Instructions</label>
                    <Textarea 
                      className="min-h-[80px] text-sm p-3 border-muted focus-visible:ring-1 resize-none bg-muted/20 shadow-inner"
                      value={selectedPost.instructions || ""} 
                      placeholder="Context for the AI to generate this post..."
                      onChange={(e) => {
                         setPosts(posts.map(p => p.id === selectedPostId ? { ...p, instructions: e.target.value } : p));
                      }}
                    />
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Caption</label>
                    <Textarea 
                      className="min-h-[300px] text-base leading-relaxed p-4 border-muted focus-visible:ring-1 resize-none bg-background/50 shadow-inner"
                      value={selectedPost.caption}
                      onChange={(e) => {
                         setPosts(posts.map(p => p.id === selectedPostId ? { ...p, caption: e.target.value } : p));
                      }}
                    />
                    <div className="flex justify-end text-xs text-muted-foreground">
                      {selectedPost.caption.length} chars
                    </div>
                  </div>

                  <div className="space-y-2">
                     <label className="text-sm font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                        <Hash className="size-3" /> Hashtags
                     </label>
                     <div className="flex flex-wrap gap-2 p-3 bg-muted/20 rounded-md border border-muted/50 min-h-[60px]">
                        {selectedPost.hashtags.map(tag => (
                          <Badge key={tag} variant="secondary" className="text-xs hover:bg-secondary/80 cursor-pointer">
                            {tag}
                          </Badge>
                        ))}
                        <Button variant="ghost" size="icon" className="h-5 w-5 rounded-full ml-1">
                          <Plus className="size-3" />
                        </Button>
                     </div>
                  </div>
                </div>

                {/* Sidebar: Artwork & Metadata */}
                <div className="w-72 bg-muted/5 p-6 space-y-6 overflow-y-auto shrink-0">
                  <div className="space-y-3">
                    <label className="text-sm font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                      <Type className="size-3" /> Post Style
                    </label>
                    <Select 
                      value={selectedPost.style} 
                      onValueChange={(val) => {
                         setPosts(posts.map(p => p.id === selectedPostId ? { ...p, style: val } : p));
                      }}
                    >
                      <SelectTrigger className="w-full bg-card">
                        <SelectValue placeholder="Select style" />
                      </SelectTrigger>
                      <SelectContent>
                        {initialBrandVoice.postStyles.map((style) => (
                          <SelectItem key={style.name} value={style.name}>
                            {style.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-3">
                    <label className="text-sm font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                      <ImageIcon className="size-3" /> Artwork Direction
                    </label>
                    <div className="bg-card border rounded-md p-4 space-y-3 shadow-sm">
                      <div>
                        <span className="text-xs text-muted-foreground block mb-1">Headline Text</span>
                        <Input defaultValue={selectedPost.artworkHeading} className="h-8 text-sm font-medium" />
                      </div>
                      <Separator />
                      <div>
                        <span className="text-xs text-muted-foreground block mb-1">Designer Notes</span>
                        <ul className="text-xs space-y-1 list-disc pl-4 text-muted-foreground">
                          {selectedPost.designerNotes.map((note, i) => (
                            <li key={i}>{note}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                  
                  <div className="pt-4">
                     <Button variant="outline" className="w-full text-xs h-9 border-dashed text-muted-foreground hover:text-foreground">
                       <RefreshCw className="size-3 mr-2" />
                       Regenerate Draft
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
    </Layout>
  );
}
