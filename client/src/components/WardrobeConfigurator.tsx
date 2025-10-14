import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Plus, Minus, Check } from "lucide-react";
import type { WardrobeSize, ComponentItem } from "@shared/schema";

const WARDROBE_SIZES = [
  { width: 100, height: 200, depth: 60, price: 299 },
  { width: 150, height: 200, depth: 60, price: 399 },
  { width: 200, height: 200, depth: 60, price: 499 },
  { width: 250, height: 236, depth: 60, price: 599 },
];

const COMPONENTS = [
  { id: 'shelf-1', type: 'shelf' as const, name: 'Shelf', price: 15 },
  { id: 'drawer-1', type: 'drawer' as const, name: 'Drawer Unit', price: 45 },
  { id: 'rail-1', type: 'hanging-rail' as const, name: 'Hanging Rail', price: 25 },
  { id: 'shoe-1', type: 'shoe-rack' as const, name: 'Shoe Rack', price: 35 },
];

interface WardrobeConfiguratorProps {
  onAddToCart?: (config: any) => void;
}

export default function WardrobeConfigurator({ onAddToCart }: WardrobeConfiguratorProps) {
  const [selectedSize, setSelectedSize] = useState<WardrobeSize & { price: number }>(WARDROBE_SIZES[1]);
  const [components, setComponents] = useState<ComponentItem[]>([]);

  const addComponent = (comp: typeof COMPONENTS[0]) => {
    const newComponent: ComponentItem = {
      ...comp,
      id: `${comp.id}-${Date.now()}`,
    };
    setComponents([...components, newComponent]);
  };

  const removeComponent = (id: string) => {
    setComponents(components.filter(c => c.id !== id));
  };

  const totalPrice = selectedSize.price + components.reduce((sum, c) => sum + c.price, 0);

  const handleAddToCart = () => {
    onAddToCart?.({
      productType: 'wardrobe',
      size: selectedSize,
      components,
      basePrice: selectedSize.price,
      totalPrice,
    });
  };

  return (
    <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="grid lg:grid-cols-[1fr,400px] gap-8">
        <div>
          <Card>
            <CardHeader>
              <CardTitle>Wardrobe Preview</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="min-h-[400px] bg-muted rounded-lg flex items-center justify-center relative">
                <div 
                  className="bg-card border-2 border-primary rounded-md flex flex-col justify-between p-4"
                  style={{ 
                    width: `${selectedSize.width * 1.5}px`, 
                    height: `${selectedSize.height * 1.5}px`,
                    maxWidth: '90%',
                    maxHeight: '90%'
                  }}
                >
                  <div className="text-xs text-muted-foreground text-center">
                    {selectedSize.width}W × {selectedSize.height}H × {selectedSize.depth}D cm
                  </div>
                  <div className="flex-1 flex flex-col gap-2 mt-4">
                    {components.map((comp, idx) => (
                      <div key={comp.id} className="bg-muted px-2 py-1 rounded text-xs flex items-center justify-between">
                        <span>{comp.name}</span>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-5 w-5"
                          onClick={() => removeComponent(comp.id)}
                          data-testid={`button-remove-component-${idx}`}
                        >
                          <Minus className="h-3 w-3" />
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Dimensions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {WARDROBE_SIZES.map((size) => (
                <Button
                  key={`${size.width}-${size.height}`}
                  variant={selectedSize.width === size.width && selectedSize.height === size.height ? "default" : "outline"}
                  className="w-full justify-between"
                  onClick={() => setSelectedSize(size)}
                  data-testid={`button-size-${size.width}x${size.height}`}
                >
                  <span>{size.width}×{size.height}×{size.depth} cm</span>
                  <span>${size.price}</span>
                  {selectedSize.width === size.width && selectedSize.height === size.height && (
                    <Check className="h-4 w-4 ml-2" />
                  )}
                </Button>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Components</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {COMPONENTS.map((comp) => (
                <Button
                  key={comp.id}
                  variant="outline"
                  className="w-full justify-between"
                  onClick={() => addComponent(comp)}
                  data-testid={`button-add-${comp.type}`}
                >
                  <span>{comp.name}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-muted-foreground">${comp.price}</span>
                    <Plus className="h-4 w-4" />
                  </div>
                </Button>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6 space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Base Price</span>
                <span className="font-medium">${selectedSize.price}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Components ({components.length})</span>
                <span className="font-medium">${components.reduce((sum, c) => sum + c.price, 0)}</span>
              </div>
              <Separator />
              <div className="flex justify-between items-center text-lg font-bold">
                <span>Total</span>
                <span data-testid="text-total-price">${totalPrice}</span>
              </div>
              <Button 
                className="w-full" 
                size="lg"
                onClick={handleAddToCart}
                data-testid="button-add-to-cart"
              >
                Add to Cart
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
