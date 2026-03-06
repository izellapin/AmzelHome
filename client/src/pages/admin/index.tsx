import { useEffect, useState } from "react";
import { Switch, Route, Link, useLocation } from "wouter";
import {
  LayoutDashboard,
  ShoppingBag,
  Package,
  Settings,
  ChevronRight,
  LogOut,
  BarChart3,
  Palette,
  Loader2,
  Tag,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import AdminDashboard from "./Dashboard";
import AdminOrders from "./Orders";
import AdminProducts from "./Products";
import AdminColors from "./Colors";
import AdminPricing from "./Pricing";
import AdminSettings from "./Settings";
import AdminAnalytics from "./Analytics";

const NAV_ITEMS = [
  { path: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { path: "/admin/orders", label: "Orders", icon: ShoppingBag },
  { path: "/admin/products", label: "Products", icon: Package },
  { path: "/admin/colors", label: "Colors", icon: Palette },
  { path: "/admin/pricing", label: "Pricing", icon: Tag },
  { path: "/admin/analytics", label: "Analytics", icon: BarChart3 },
  { path: "/admin/settings", label: "Settings", icon: Settings },
];

function NavItem({
  path,
  label,
  icon: Icon,
  exact,
}: (typeof NAV_ITEMS)[number]) {
  const [location] = useLocation();
  const active = exact ? location === path : location.startsWith(path);

  return (
    <Link href={path}>
      <div
        className={cn(
          "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium cursor-pointer transition-colors",
          active
            ? "bg-primary text-primary-foreground"
            : "text-muted-foreground hover:bg-muted hover:text-foreground"
        )}
      >
        <Icon className="h-4 w-4 shrink-0" />
        <span>{label}</span>
        {active && <ChevronRight className="h-3 w-3 ml-auto opacity-60" />}
      </div>
    </Link>
  );
}

export default function AdminLayout() {
  const [, setLocation] = useLocation();
  const [checking, setChecking] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    fetch("/api/admin/session", { credentials: "include" })
      .then(res => {
        if (res.status === 401 || res.status === 403) {
          setLocation("/admin/login");
        } else {
          setChecking(false);
        }
      })
      .catch(() => setLocation("/admin/login"));
  }, [setLocation]);

  async function handleLogout() {
    try {
      await apiRequest("POST", "/api/admin/logout");
    } catch {
      // ignore
    }
    toast({ title: "Signed out", description: "You have been logged out." });
    setLocation("/admin/login");
  }

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-background">
      {/* Sidebar */}
      <aside className="w-60 shrink-0 border-r flex flex-col">
        {/* Brand */}
        <div className="h-14 flex items-center gap-2.5 px-4 border-b">
          <div className="h-7 w-7 rounded bg-primary flex items-center justify-center">
            <span className="text-primary-foreground text-xs font-bold">A</span>
          </div>
          <div className="leading-none">
            <p className="font-semibold text-sm">Amzel</p>
            <p className="text-[11px] text-muted-foreground">Admin Panel</p>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 p-3 space-y-0.5">
          {NAV_ITEMS.map((item) => (
            <NavItem key={item.path} {...item} />
          ))}
        </nav>

        {/* Footer */}
        <div className="p-3 border-t flex flex-col gap-0.5">
          <Link href="/">
            <div className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer transition-colors">
              <ChevronRight className="h-4 w-4 shrink-0 rotate-180" />
              <span>Back to site</span>
            </div>
          </Link>
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer transition-colors w-full text-left"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 flex flex-col min-w-0">
        <Switch>
          <Route path="/admin" component={AdminDashboard} />
          <Route path="/admin/orders" component={AdminOrders} />
          <Route path="/admin/products" component={AdminProducts} />
          <Route path="/admin/colors" component={AdminColors} />
          <Route path="/admin/pricing" component={AdminPricing} />
          <Route path="/admin/analytics" component={AdminAnalytics} />
          <Route path="/admin/settings" component={AdminSettings} />
        </Switch>
      </main>
    </div>
  );
}
