import { Link, useLocation } from "wouter";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Lightbulb,
  PenTool,
  Mic,
  Settings,
  Megaphone,
  ChevronRight,
  ChevronDown,
  Building2,
  Plus,
  Check,
  Trash2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useBrand } from "@/lib/brandContext";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

export default function Layout({ children, fullWidth }: { children: React.ReactNode; fullWidth?: boolean }) {
  const [location] = useLocation();
  const { activeBrandId, activeBrand, brands, setActiveBrandId } = useBrand();
  const [brandMenuOpen, setBrandMenuOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [newBrandName, setNewBrandName] = useState("");
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const navItems = [
    { href: "/", label: "Ingest", icon: Mic },
    { href: "/ideas", label: "Ideas", icon: Lightbulb },
    { href: "/posts", label: "Posts", icon: PenTool },
    { href: "/brand-voice", label: "Brand Voice", icon: Megaphone },
  ];

  const settingsItem = { href: "/settings", label: "Settings", icon: Settings };

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((w) => w[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const isColorLight = (hex: string | undefined | null): boolean => {
    if (!hex) return false;
    const cleaned = hex.replace("#", "");
    if (cleaned.length < 6) return false;
    const r = parseInt(cleaned.substring(0, 2), 16);
    const g = parseInt(cleaned.substring(2, 4), 16);
    const b = parseInt(cleaned.substring(4, 6), 16);
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luminance > 0.6;
  };

  const headerTextColor = isColorLight(activeBrand?.primaryColor) ? "text-black" : "text-white";

  const handleCreateBrand = async () => {
    if (!newBrandName.trim()) return;
    try {
      const res = await apiRequest("POST", "/api/brands", { name: newBrandName.trim() });
      const brand = await res.json();
      await queryClient.invalidateQueries({ queryKey: ["/api/brands"] });
      setActiveBrandId(brand.id);
      setNewBrandName("");
      setIsCreating(false);
      toast({ title: "Brand created" });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  const handleDeleteBrand = async (id: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (brands.length <= 1) {
      toast({ title: "Cannot delete", description: "You need at least one brand.", variant: "destructive" });
      return;
    }
    try {
      await apiRequest("DELETE", `/api/brand-voice/${id}`);
      await queryClient.invalidateQueries({ queryKey: ["/api/brands"] });
      if (activeBrandId === id) {
        const remaining = brands.filter(b => b.id !== id);
        if (remaining.length > 0) setActiveBrandId(remaining[0].id);
      }
      toast({ title: "Brand deleted" });
    } catch (err: any) {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    }
  };

  return (
    <div className="flex h-screen w-full bg-background font-sans text-foreground overflow-hidden">
      <aside className="w-64 bg-sidebar border-r border-sidebar-border flex flex-col shrink-0 transition-all duration-300">
        <div
          className="p-6 flex items-center gap-3 transition-colors duration-300"
          style={activeBrand?.primaryColor ? { backgroundColor: activeBrand.primaryColor } : undefined}
        >
          {activeBrand?.logoUrl ? (
            <div className="size-8 rounded-lg bg-white/20 flex items-center justify-center overflow-hidden shrink-0">
              <img
                src={activeBrand.logoUrl}
                alt={activeBrand.name}
                className="max-w-full max-h-full object-contain"
              />
            </div>
          ) : (
            <div className={cn("size-8 rounded-lg bg-white/20 flex items-center justify-center font-bold text-lg shrink-0", headerTextColor)}>
              {activeBrand ? getInitials(activeBrand.name) : "M"}
            </div>
          )}
          <span className={cn("font-semibold tracking-tight text-lg truncate", headerTextColor)}>
            {activeBrand?.name || "Monthly.Content"}
          </span>
        </div>

        <nav className="flex-1 px-4 py-6 space-y-1">
          {navItems.map((item) => {
            const isActive = location === item.href;
            return (
              <Link key={item.href} href={item.href}>
                <div
                  data-testid={`nav-${item.label.toLowerCase().replace(" ", "-")}`}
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

        <div className="px-4 pb-2">
          <div className="border-t border-sidebar-border pt-2 mb-2">
            <Link href={settingsItem.href}>
              <div
                data-testid="nav-settings"
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-all duration-200 cursor-pointer group",
                  location === settingsItem.href
                    ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-sm"
                    : "text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                )}
              >
                <settingsItem.icon className={cn("size-4 transition-colors", location === settingsItem.href ? "text-sidebar-primary" : "text-sidebar-foreground/50 group-hover:text-sidebar-foreground")} />
                {settingsItem.label}
                {location === settingsItem.href && <ChevronRight className="ml-auto size-3 opacity-50" />}
              </div>
            </Link>
          </div>
        </div>

        <div className="px-4 pb-4">
          <div className="relative">
            <button
              data-testid="brand-selector-toggle"
              onClick={() => setBrandMenuOpen(!brandMenuOpen)}
              className={cn(
                "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-200 cursor-pointer",
                "border border-sidebar-border hover:bg-sidebar-accent/50",
                brandMenuOpen && "bg-sidebar-accent/50"
              )}
            >
              {activeBrand?.logoUrl ? (
                <div className="size-8 rounded-md bg-sidebar-primary/10 border border-sidebar-primary/20 flex items-center justify-center overflow-hidden shrink-0">
                  <img
                    src={activeBrand.logoUrl}
                    alt={activeBrand.name}
                    className="size-full object-contain"
                  />
                </div>
              ) : (
                <div className="size-8 rounded-md bg-sidebar-primary/10 border border-sidebar-primary/20 flex items-center justify-center text-xs font-bold text-sidebar-primary shrink-0">
                  {activeBrand ? getInitials(activeBrand.name) : <Building2 className="size-4" />}
                </div>
              )}
              <div className="flex flex-col items-start min-w-0 flex-1">
                <span className="text-xs text-sidebar-foreground/50 leading-none">Active Brand</span>
                <span className="text-sm font-medium text-sidebar-foreground truncate w-full text-left">
                  {activeBrand?.name || "Select brand"}
                </span>
              </div>
              <ChevronDown className={cn("size-3.5 text-sidebar-foreground/50 transition-transform shrink-0", brandMenuOpen && "rotate-180")} />
            </button>

            {brandMenuOpen && (
              <div
                data-testid="brand-selector-menu"
                className="absolute bottom-full left-0 right-0 mb-1 bg-popover border border-border rounded-lg shadow-lg z-50 overflow-hidden"
              >
                <div className="p-1.5 max-h-48 overflow-y-auto">
                  {brands.map((brand) => (
                    <div
                      key={brand.id}
                      data-testid={`brand-option-${brand.id}`}
                      onClick={() => {
                        setActiveBrandId(brand.id);
                        setBrandMenuOpen(false);
                        queryClient.invalidateQueries();
                      }}
                      className={cn(
                        "flex items-center gap-2.5 px-2.5 py-2 rounded-md text-sm cursor-pointer transition-colors group/item",
                        brand.id === activeBrandId
                          ? "bg-accent text-accent-foreground"
                          : "hover:bg-muted text-foreground"
                      )}
                    >
                      {brand.logoUrl ? (
                        <div className="size-6 rounded-md bg-primary/10 border border-primary/20 flex items-center justify-center overflow-hidden shrink-0">
                          <img
                            src={brand.logoUrl}
                            alt={brand.name}
                            className="size-full object-contain"
                          />
                        </div>
                      ) : (
                        <div className="size-6 rounded-md bg-primary/10 border border-primary/20 flex items-center justify-center text-[10px] font-bold text-primary shrink-0">
                          {getInitials(brand.name)}
                        </div>
                      )}
                      <span className="truncate flex-1">{brand.name}</span>
                      {brand.id === activeBrandId && <Check className="size-3.5 text-primary shrink-0" />}
                      {brands.length > 1 && (
                        <button
                          data-testid={`delete-brand-${brand.id}`}
                          onClick={(e) => handleDeleteBrand(brand.id, e)}
                          className="opacity-0 group-hover/item:opacity-100 shrink-0 p-0.5 rounded hover:bg-destructive/10 hover:text-destructive transition-all"
                        >
                          <Trash2 className="size-3" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <div className="border-t border-border p-1.5">
                  {isCreating ? (
                    <div className="flex items-center gap-1.5 px-1">
                      <input
                        data-testid="new-brand-name-input"
                        autoFocus
                        value={newBrandName}
                        onChange={(e) => setNewBrandName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleCreateBrand();
                          if (e.key === "Escape") { setIsCreating(false); setNewBrandName(""); }
                        }}
                        placeholder="Brand name..."
                        className="flex-1 text-sm bg-transparent border border-input rounded-md px-2 py-1.5 outline-none focus:ring-1 focus:ring-ring"
                      />
                      <button
                        data-testid="confirm-new-brand"
                        onClick={handleCreateBrand}
                        className="p-1.5 rounded-md hover:bg-primary/10 text-primary"
                      >
                        <Check className="size-3.5" />
                      </button>
                    </div>
                  ) : (
                    <button
                      data-testid="add-brand-button"
                      onClick={() => setIsCreating(true)}
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-sm cursor-pointer hover:bg-muted text-muted-foreground transition-colors"
                    >
                      <Plus className="size-3.5" />
                      Add new brand
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </aside>

      <main className={cn("flex-1 bg-background/50 relative", fullWidth ? "overflow-hidden" : "overflow-auto")}>
        <div className="absolute inset-0 bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] [background-size:16px_16px] [mask-image:radial-gradient(ellipse_50%_50%_at_50%_50%,#000_70%,transparent_100%)] pointer-events-none opacity-40"></div>
        <div className={cn("relative z-10", fullWidth ? "p-4 h-full" : "container max-w-5xl mx-auto p-8")}>
          {children}
        </div>
      </main>
    </div>
  );
}
