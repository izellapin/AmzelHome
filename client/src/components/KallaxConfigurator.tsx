import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Check, Plus } from "lucide-react";
import type { KallaxSize, ComponentItem } from "@shared/schema";

const KALLAX_SIZES = [
  { cols: 2, rows: 2, price: 79 },
  { cols: 2, rows: 4, price: 129 },
  { cols: 4, rows: 4, price: 179 },
  { cols: 5, rows: 5, price: 249 },
];

const INSERTS = [
  { id: 'door-1', type: 'kallax-door' as const, name: 'Door Insert', price: 20 },
  { id: 'drawer-1', type: 'kallax-drawer' as const, name: 'Drawer Insert', price: 25 },
  { id: 'basket-1', type: 'kallax-basket' as const, name: 'Basket Insert', price: 15 },
];

interface KallaxConfiguratorProps {
  onAddToCart?: (config: { productType: 'kallax', size: KallaxSize, components: ComponentItem[], basePrice: number, totalPrice: number }) => void;
}

export default function KallaxConfigurator({ onAddToCart }: KallaxConfiguratorProps) {
  const [selectedSize, setSelectedSize] = useState<KallaxSize & { price: number }>(KALLAX_SIZES[1]);
  const [inserts, setInserts] = useState<ComponentItem[]>([]);

  const addInsert = (insert: typeof INSERTS[0]) => {
    const newInsert: ComponentItem = {
      ...insert,
      id: `${insert.id}-${Date.now()}`,
    };
    setInserts([...inserts, newInsert]);
  };

  const totalPrice = selectedSize.price + inserts.reduce((sum, i) => sum + i.price, 0);

  const handleAddToCart = () => {
    onAddToCart?.({
      productType: 'kallax',
      size: selectedSize,
      components: inserts,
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
              <CardTitle>KALLAX Preview</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="min-h-[400px] bg-muted rounded-lg flex items-center justify-center p-8">
                <div 
                  className="grid gap-2 border-4 border-primary rounded-md p-2 bg-card"
                  style={{ 
                    gridTemplateColumns: `repeat(${selectedSize.cols}, 1fr)`,
                    gridTemplateRows: `repeat(${selectedSize.rows}, 1fr)`,
                  }}
                >
                  {Array.from({ length: selectedSize.cols * selectedSize.rows }).map((_, idx) => (
                    <div 
                      key={idx} 
                      className="w-16 h-16 border-2 border-muted-foreground/20 rounded bg-background flex items-center justify-center"
                    >
                      {inserts[idx] && (
                        <span className="text-xs text-center px-1">{inserts[idx].name.split(' ')[0]}</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Grid Size</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {KALLAX_SIZES.map((size) => (
                <Button
                  key={`${size.cols}-${size.rows}`}
                  variant={selectedSize.cols === size.cols && selectedSize.rows === size.rows ? "default" : "outline"}
                  className="w-full justify-between"
                  onClick={() => setSelectedSize(size)}
                  data-testid={`button-size-${size.cols}x${size.rows}`}
                >
                  <span>{size.cols} × {size.rows}</span>
                  <span>${size.price}</span>
                  {selectedSize.cols === size.cols && selectedSize.rows === size.rows && (
                    <Check className="h-4 w-4 ml-2" />
                  )}
                </Button>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Inserts</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {INSERTS.map((insert) => (
                <Button
                  key={insert.id}
                  variant="outline"
                  className="w-full justify-between"
                  onClick={() => addInsert(insert)}
                  data-testid={`button-add-${insert.type}`}
                >
                  <span>{insert.name}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-muted-foreground">${insert.price}</span>
                    <Plus className="h-4 w-4" />
                  </div>
                </Button>
              ))}
              {inserts.length > 0 && (
                <div className="text-xs text-muted-foreground pt-2">
                  Added {inserts.length} insert(s)
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-6 space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Base Price</span>
                <span className="font-medium">${selectedSize.price}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Inserts ({inserts.length})</span>
                <span className="font-medium">${inserts.reduce((sum, i) => sum + i.price, 0)}</span>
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
