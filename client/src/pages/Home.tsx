import { useContext } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { CartContext } from "@/lib/cartContext";
import Hero from "@/components/Hero";
import HowItWorks from "@/components/HowItWorks";
import { ShoppingCart } from "lucide-react";

export default function Home() {
  const [, setLocation] = useLocation();
  const { cartItems } = useContext(CartContext);

  const handleGetStarted = () => {
    setLocation('/configure/wardrobe');
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b sticky top-0 z-50 bg-background/95 backdrop-blur">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-8">
              <h1 className="text-2xl font-bold">Amzel</h1>
              <nav className="hidden md:flex gap-6">
                <a href="#how-it-works" className="text-sm hover-elevate px-3 py-2 rounded-md">
                  How it Works
                </a>
                <a href="#products" className="text-sm hover-elevate px-3 py-2 rounded-md">
                  Configure
                </a>
              </nav>
            </div>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setLocation('/checkout')}
              className="relative"
              data-testid="button-cart"
            >
              <ShoppingCart className="h-5 w-5" />
              {cartItems.length > 0 && (
                <span className="absolute -top-1 -right-1 bg-primary text-primary-foreground text-xs rounded-full h-5 w-5 flex items-center justify-center">
                  {cartItems.length}
                </span>
              )}
            </Button>
          </div>
        </div>
      </header>
      
      <Hero onGetStarted={handleGetStarted} />
      
      <div id="how-it-works">
        <HowItWorks />
      </div>
      
      <section id="products" className="py-20 bg-muted/50">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-4xl font-bold mb-4">Design Your PAX Wardrobe</h2>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
              Create your custom wardrobe with our interactive configurator. 
              Choose frames, doors, handles, and interior components to build your perfect storage solution.
            </p>
          </div>
          
          <div className="flex justify-center">
            <div className="max-w-md w-full">
              <div className="border-2 rounded-lg p-8 hover-elevate">
                <h3 className="text-2xl font-bold mb-4">PAX Wardrobe Configurator</h3>
                <p className="text-muted-foreground mb-6">
                  Build your wardrobe step by step: frames, doors, handles, and interiors. 
                  Includes regular and corner frame options with live 3D preview.
                </p>
                <Button 
                  onClick={handleGetStarted}
                  size="lg"
                  className="w-full"
                  data-testid="button-configure-wardrobe"
                >
                  Start Configuring
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
