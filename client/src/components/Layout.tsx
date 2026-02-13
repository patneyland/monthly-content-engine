import { Link, useLocation } from "wouter";
import { 
  LayoutDashboard, 
  Lightbulb, 
  PenTool, 
  Mic, 
  Settings, 
  Megaphone,
  ChevronRight
} from "lucide-react";
import { cn } from "@/lib/utils";

export default function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();

  const navItems = [
    { href: "/", label: "Ingest", icon: Mic },
    { href: "/ideas", label: "Ideas", icon: Lightbulb },
    { href: "/posts", label: "Posts", icon: PenTool },
    { href: "/brand-voice", label: "Brand Voice", icon: Megaphone },
    { href: "/settings", label: "Settings", icon: Settings },
  ];

  return (
    <div className="flex h-screen w-full bg-background font-sans text-foreground overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 bg-sidebar border-r border-sidebar-border flex flex-col shrink-0 transition-all duration-300">
        <div className="p-6 flex items-center gap-3">
          <div className="size-8 rounded-lg bg-sidebar-primary flex items-center justify-center text-sidebar-primary-foreground font-bold text-lg shadow-lg shadow-sidebar-primary/20">
            M
          </div>
          <span className="font-semibold text-sidebar-foreground tracking-tight text-lg">Monthly.Content</span>
        </div>

        <nav className="flex-1 px-4 py-6 space-y-1">
          {navItems.map((item) => {
            const isActive = location === item.href;
            return (
              <Link key={item.href} href={item.href}>
                <div
                  className={cn(
                    "flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-all duration-200 cursor-pointer group",
                    isActive
                      ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-sm"
                      : "text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                  )}
                >
                  <item.icon className={cn("size-4 transition-colors", isActive ? "text-sidebar-primary" : "text-sidebar-foreground/50 group-hover:text-sidebar-foreground")} />
                  {item.label}
                  {isActive && <ChevronRight className="ml-auto size-3 opacity-50" />}
                </div>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-sidebar-border">
          <div className="flex items-center gap-3 px-3 py-2">
            <div className="size-8 rounded-full bg-sidebar-accent border border-sidebar-border flex items-center justify-center text-xs text-sidebar-foreground">
              JD
            </div>
            <div className="flex flex-col">
              <span className="text-xs font-medium text-sidebar-foreground">John Doe</span>
              <span className="text-[10px] text-sidebar-foreground/50">Pro Plan</span>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-auto bg-background/50 relative">
         <div className="absolute inset-0 bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] [background-size:16px_16px] [mask-image:radial-gradient(ellipse_50%_50%_at_50%_50%,#000_70%,transparent_100%)] pointer-events-none opacity-40"></div>
        <div className="container max-w-5xl mx-auto p-8 relative z-10">
          {children}
        </div>
      </main>
    </div>
  );
}
