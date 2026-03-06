import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { CartProvider } from "@/lib/cartContext";
import { CatalogProvider } from "@/lib/catalogContext";
import NotFound from "@/pages/not-found";
import Home from "@/pages/Home";
import ConfigureWardrobe from "@/pages/ConfigureWardrobe";
import Checkout from "@/pages/Checkout";
import AdminLayout from "@/pages/admin";
import AdminLogin from "@/pages/admin/Login";
import OrderConfirmation from "@/pages/OrderConfirmation";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route path="/configure/wardrobe" component={ConfigureWardrobe} />
      <Route path="/checkout" component={Checkout} />
      <Route path="/order-confirmation" component={OrderConfirmation} />
      <Route path="/admin/login" component={AdminLogin} />
      <Route path="/admin" component={AdminLayout} />
      <Route path="/admin/:rest*" component={AdminLayout} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <CatalogProvider>
          <CartProvider>
            <Toaster />
            <Router />
          </CartProvider>
        </CatalogProvider>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
