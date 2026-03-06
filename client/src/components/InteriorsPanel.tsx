import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { AlertCircle, Trash2 } from "lucide-react";
import type { Frame, InteriorItem, InteriorItemType, Width, Depth } from "@shared/schema";
import { INTERIOR_PRICES } from "@shared/pricing";
import { hasInteriorCollision } from "@shared/buildState";

interface InteriorsPanelProps {
  frames: Frame[];
  interiors: InteriorItem[];
  selectedFrameId?: string;
  onAddInterior: (interior: Omit<InteriorItem, 'id'>) => void;
  onRemoveInterior: (interiorId: string) => void;
  onSelectFrame: (frameId: string) => void;
}

export default function InteriorsPanel({
  frames,
  interiors,
  selectedFrameId,
  onAddInterior,
  onRemoveInterior,
  onSelectFrame,
}: InteriorsPanelProps) {
  const [interiorType, setInteriorType] = useState<InteriorItemType>('shelf');
  const [yPosition, setYPosition] = useState<number>(100);
  const [collisionError, setCollisionError] = useState<string | null>(null);

  const selectedFrame = frames.find(f => f.id === selectedFrameId);
  const frameInteriors = interiors.filter(i => i.frameId === selectedFrameId);

  const interiorPrice = INTERIOR_PRICES[interiorType];
  const maxHeight = selectedFrame?.height || 236;

  const handleAddInterior = () => {
    if (!selectedFrame) return;

    if (hasInteriorCollision(interiors, selectedFrame.id, yPosition, interiorType)) {
      setCollisionError(`A ${interiorType} at ${yPosition} cm overlaps with an existing item. Move the position slider to a free height.`);
      return;
    }

    setCollisionError(null);
    const width = selectedFrame.type === 'regular' ? selectedFrame.width : selectedFrame.depth;
    const depth = selectedFrame.depth;
    onAddInterior({ frameId: selectedFrame.id, kind: interiorType, y: yPosition, width, depth });
  };

  const getFrameLabel = (frame: Frame) => {
    if (frame.type === 'corner') return 'Corner';
    return `${frame.width}cm (H:${frame.height} D:${frame.depth})`;
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Select Frame</CardTitle>
          <p className="text-sm text-muted-foreground">
            Choose a frame to add interior components
          </p>
        </CardHeader>
        <CardContent className="space-y-2">
          {frames.map((frame, idx) => (
            <div
              key={frame.id}
              className={`flex items-center justify-between p-3 border rounded-lg cursor-pointer hover-elevate ${
                selectedFrameId === frame.id ? 'border-primary bg-primary/5' : ''
              }`}
              onClick={() => onSelectFrame(frame.id)}
              data-testid={`select-interior-frame-${idx}`}
            >
              <div className="flex items-center gap-2">
                <Badge variant="secondary">
                  {frame.type === 'regular' ? `${frame.width}cm` : 'Corner'}
                </Badge>
                <span className="text-sm">H:{frame.height} D:{frame.depth}</span>
              </div>
              <Badge variant="outline">
                {frameInteriors.length} items
              </Badge>
            </div>
          ))}
        </CardContent>
      </Card>

      {selectedFrame && (
        <Card>
          <CardHeader>
            <CardTitle>Add Interior Components</CardTitle>
            <p className="text-sm text-muted-foreground">
              Add shelves, drawers, and other items to the selected frame
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Component Type</Label>
              <RadioGroup value={interiorType} onValueChange={(v) => { setInteriorType(v as InteriorItemType); setCollisionError(null); }}>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="shelf" id="type-shelf" data-testid="radio-interior-shelf" />
                  <Label htmlFor="type-shelf">Shelf ${INTERIOR_PRICES.shelf}</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="drawer" id="type-drawer" data-testid="radio-interior-drawer" />
                  <Label htmlFor="type-drawer">Drawer ${INTERIOR_PRICES.drawer}</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="rail" id="type-rail" data-testid="radio-interior-rail" />
                  <Label htmlFor="type-rail">Hanging Rail ${INTERIOR_PRICES.rail}</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="basket" id="type-basket" data-testid="radio-interior-basket" />
                  <Label htmlFor="type-basket">Basket ${INTERIOR_PRICES.basket}</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="shoe-shelf" id="type-shoe-shelf" data-testid="radio-interior-shoe-shelf" />
                  <Label htmlFor="type-shoe-shelf">Shoe Shelf ${INTERIOR_PRICES['shoe-shelf']}</Label>
                </div>
                <div className="flex items-center space-x-2">
                  <RadioGroupItem value="pull-out-tray" id="type-pull-out-tray" data-testid="radio-interior-pull-out-tray" />
                  <Label htmlFor="type-pull-out-tray">Pull-out Tray ${INTERIOR_PRICES['pull-out-tray']}</Label>
                </div>
              </RadioGroup>
            </div>

            <div className="space-y-2">
              <Label>Position (from floor)</Label>
              <div className="flex items-center gap-4">
                <Slider
                  value={[yPosition]}
                  onValueChange={(v) => { setYPosition(v[0]); setCollisionError(null); }}
                  min={0}
                  max={maxHeight}
                  step={3.2}
                  className="flex-1"
                  data-testid="slider-y-position"
                />
                <span className="text-sm font-mono w-16 text-right" data-testid="text-y-position">
                  {yPosition}cm
                </span>
              </div>
            </div>

            <div className="flex justify-between items-center pt-4 border-t">
              <span className="font-semibold">Price:</span>
              <span className="text-lg font-bold" data-testid="text-interior-price">${interiorPrice}</span>
            </div>

            <Button
              onClick={handleAddInterior}
              className="w-full"
              data-testid="button-add-interior"
            >
              Add {interiorType}
            </Button>

            {collisionError && (
              <div className="flex items-start gap-2 text-sm text-destructive" data-testid="interior-collision-error">
                <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                <span>{collisionError}</span>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {selectedFrame && frameInteriors.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Frame Interior ({frameInteriors.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {frameInteriors
              .sort((a, b) => b.y - a.y)
              .map((interior, idx) => (
                <div
                  key={interior.id}
                  className="flex items-center justify-between p-3 border rounded-lg hover-elevate"
                  data-testid={`interior-item-${idx}`}
                >
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary">{interior.kind}</Badge>
                    <span className="text-sm">@ {interior.y}cm</span>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={() => onRemoveInterior(interior.id)}
                    data-testid={`button-remove-interior-${idx}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
