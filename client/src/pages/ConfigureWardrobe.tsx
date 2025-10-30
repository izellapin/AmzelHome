import { useContext } from "react";
import { useLocation } from "wouter";
import PaxConfigurator from "@/components/PaxConfigurator";
import { CartContext } from "@/lib/cartContext";
import type { ConfiguredProduct } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";

export default function ConfigureWardrobe() {
  const [, setLocation] = useLocation();
  const { addToCart } = useContext(CartContext);
  const { toast } = useToast();

  const handleAddToCart = (config: Omit<ConfiguredProduct, 'id'>) => {
    const product: ConfiguredProduct = {
      id: `product-${Date.now()}`,
      ...config,
    };
    addToCart(product);
    
    toast({
      title: "Added to cart",
      description: "Your PAX wardrobe configuration has been added to your cart.",
    });
  };

  return <PaxConfigurator onAddToCart={handleAddToCart} />;
}
