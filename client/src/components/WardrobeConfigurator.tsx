import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import CorpSelector from "./CorpSelector";
import CorpArrangement from "./CorpArrangement";
import ComponentPalette from "./ComponentPalette";
import type { Corp, ComponentItem, CorpDimensions, WardrobeConfiguration } from "@shared/schema";

interface WardrobeConfiguratorProps {
  onAddToCart?: (config: any) => void;
}

const COMPONENT_TYPES = {
  shelf: { name: 'Shelf', price: 15 },
  drawer: { name: 'Drawer', price: 45 },
  'hanging-rail': { name: 'Hanging Rail', price: 25 },
  'shoe-rack': { name: 'Shoe Rack', price: 35 },
};

export default function WardrobeConfigurator({ onAddToCart }: WardrobeConfiguratorProps) {
  const [corps, setCorps] = useState<Corp[]>([]);
  const [components, setComponents] = useState<ComponentItem[]>([]);
  const [selectedCorpId, setSelectedCorpId] = useState<string | undefined>();
  const [draggedComponent, setDraggedComponent] = useState<any>(null);

  const handleAddCorp = (dimensions: CorpDimensions, price: number) => {
    const newCorp: Corp = {
      id: `corp-${Date.now()}`,
      dimensions,
      basePrice: price,
      order: corps.length,
    };
    setCorps([...corps, newCorp]);
    setSelectedCorpId(newCorp.id);
  };

  const handleReorderCorp = (corpId: string, direction: 'left' | 'right') => {
    const corpIndex = corps.findIndex(c => c.id === corpId);
    if (corpIndex === -1) return;

    const newCorps = [...corps];
    const targetIndex = direction === 'left' ? corpIndex - 1 : corpIndex + 1;
    
    if (targetIndex < 0 || targetIndex >= newCorps.length) return;

    [newCorps[corpIndex].order, newCorps[targetIndex].order] = 
    [newCorps[targetIndex].order, newCorps[corpIndex].order];

    setCorps(newCorps);
  };

  const handleRemoveCorp = (corpId: string) => {
    setCorps(corps.filter(c => c.id !== corpId));
    setComponents(components.filter(c => c.position?.corpId !== corpId));
    if (selectedCorpId === corpId) {
      setSelectedCorpId(undefined);
    }
  };

  const handleDropComponent = (corpId: string, slot: number) => {
    if (!draggedComponent) return;

    const existingComponent = components.find(
      c => c.position?.corpId === corpId && c.position?.slot === slot
    );
    
    if (existingComponent) {
      setComponents(components.filter(c => c.id !== existingComponent.id));
    }

    const newComponent: ComponentItem = {
      id: `${draggedComponent.id}-${Date.now()}`,
      type: draggedComponent.type,
      name: draggedComponent.name,
      price: draggedComponent.price,
      position: {
        corpId,
        slot,
      },
    };

    setComponents([...components, newComponent]);
    setDraggedComponent(null);
  };

  const handleStartDrag = (component: any) => {
    setDraggedComponent(component);
  };

  const totalCorpPrice = corps.reduce((sum, corp) => sum + corp.basePrice, 0);
  const totalComponentPrice = components.reduce((sum, comp) => sum + comp.price, 0);
  const totalPrice = totalCorpPrice + totalComponentPrice;

  const handleAddToCart = () => {
    const configuration: WardrobeConfiguration = {
      corps,
      components,
    };
    
    onAddToCart?.({
      productType: 'wardrobe',
      configuration,
      basePrice: totalCorpPrice,
      totalPrice,
    });
  };

  return (
    <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="grid lg:grid-cols-[1fr,350px] gap-8">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Wardrobe Arrangement</CardTitle>
              <p className="text-sm text-muted-foreground">
                Add corps and arrange them in the order you want (left to right)
              </p>
            </CardHeader>
            <CardContent>
              <CorpArrangement
                corps={corps}
                components={components}
                onReorderCorp={handleReorderCorp}
                onRemoveCorp={handleRemoveCorp}
                selectedCorpId={selectedCorpId}
                onSelectCorp={setSelectedCorpId}
                onDropComponent={handleDropComponent}
              />
            </CardContent>
          </Card>

          {selectedCorpId && (
            <Card>
              <CardHeader>
                <CardTitle>Add Components to Selected Corp</CardTitle>
                <p className="text-sm text-muted-foreground">
                  Drag components from the palette and drop them into the slots
                </p>
              </CardHeader>
              <CardContent>
                <ComponentPalette
                  onStartDrag={handleStartDrag}
                  selectedCorpId={selectedCorpId}
                />
              </CardContent>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          <CorpSelector onAddCorp={handleAddCorp} />

          <Card>
            <CardContent className="pt-6 space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Corps ({corps.length})</span>
                <span className="font-medium">${totalCorpPrice}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-muted-foreground">Components ({components.length})</span>
                <span className="font-medium">${totalComponentPrice}</span>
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
                disabled={corps.length === 0}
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
