import { useState } from "react";
import { useLocation } from "wouter";
import Header from "@/components/Header";
import Hero from "@/components/Hero";
import ProductSelector from "@/components/ProductSelector";
import HowItWorks from "@/components/HowItWorks";
import CartSidebar from "@/components/CartSidebar";
import type { CartItem } from "@shared/schema";

export default function Home() {
  const [, setLocation] = useLocation();
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);

  const handleProductSelect = (type: 'wardrobe' | 'kallax') => {
    setLocation(`/configure/${type}`);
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
      <Hero onGetStarted={() => document.getElementById('products')?.scrollIntoView({ behavior: 'smooth' })} />
      <HowItWorks />
      <div id="products">
        <ProductSelector onSelectProduct={handleProductSelect} />
      </div>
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
