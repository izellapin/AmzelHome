import { useState } from "react";
import { useLocation } from "wouter";
import Header from "@/components/Header";
import KallaxConfigurator from "@/components/KallaxConfigurator";
import CartSidebar from "@/components/CartSidebar";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import type { CartItem, ConfiguredProduct, KallaxSize, ComponentItem } from "@shared/schema";

export default function ConfigureKallax() {
  const [, setLocation] = useLocation();
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);

  const handleAddToCart = (config: { productType: 'kallax', size: KallaxSize, components: ComponentItem[], basePrice: number, totalPrice: number }) => {
    const newItem: CartItem = {
      id: `cart-${Date.now()}`,
      product: { 
        id: `product-${Date.now()}`,
        productType: 'kallax',
        configuration: { size: config.size, components: config.components },
        basePrice: config.basePrice,
        totalPrice: config.totalPrice,
      },
      quantity: 1,
    };
    setCartItems([...cartItems, newItem]);
    setIsCartOpen(true);
  };

  const handleRemoveItem = (id: string) => {
    setCartItems(cartItems.filter(item => item.id !== id));
  };

  const handleCheckout = () => {
    setLocation('/checkout');
  };

  return (
    <div className="min-h-screen bg-background">
      <Header 
        cartItemCount={cartItems.length} 
        onCartClick={() => setIsCartOpen(true)} 
      />
      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <Button
          variant="ghost"
          onClick={() => setLocation('/')}
          className="mb-4"
          data-testid="button-back"
        >
          <ArrowLeft className="h-4 w-4 mr-2" />
          Back to Home
        </Button>
        <h1 className="text-3xl font-bold mb-6">Configure Your KALLAX</h1>
      </div>
      <KallaxConfigurator onAddToCart={handleAddToCart} />
      <CartSidebar
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        items={cartItems}
        onRemoveItem={handleRemoveItem}
        onCheckout={handleCheckout}
      />
    </div>
  );
}
