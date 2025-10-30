import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Input } from "@/components/ui/input";
import { Trash2 } from "lucide-react";
import type { Frame, RegularFrame, CornerFrame, Width, Height, Depth } from "@shared/schema";
import { FRAME_PRICES, CORNER_FRAME_PRICES } from "@shared/pricing";
import { canPlaceCornerFrame } from "@shared/buildState";

interface FramesPanelProps {
  frames: Frame[];
  selectedFrameId?: string;
  onAddFrame: (frame: Omit<Frame, 'id'>, xPosition?: number) => void;
  onRemoveFrame: (frameId: string) => void;
  onSelectFrame: (frameId: string) => void;
  onReorderFrames: (frameIds: string[]) => void;
}

export default function FramesPanel({
  frames,
  selectedFrameId,
  onAddFrame,
  onRemoveFrame,
  onSelectFrame,
  onReorderFrames,
}: FramesPanelProps) {
  const [regularWidth, setRegularWidth] = useState<Width>(100);
  const [cornerOrientation, setCornerOrientation] = useState<'left' | 'right'>('left');
  const [height, setHeight] = useState<Height>(236);
  const [depth, setDepth] = useState<Depth>(58);
  const [color, setColor] = useState<'white' | 'beige' | 'gray'>('white');
  const [xPosition, setXPosition] = useState<string>('');
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  const regularPrice = FRAME_PRICES[regularWidth][height][depth];
  const cornerPrice = CORNER_FRAME_PRICES[height][depth];

  const canAddLeftCorner = canPlaceCornerFrame(frames, 'left');
  const canAddRightCorner = canPlaceCornerFrame(frames, 'right');

  const handleAddRegularFrame = () => {
    const frame: Omit<RegularFrame, 'id'> = {
      type: 'regular',
      width: regularWidth,
      height,
      depth,
      color,
      x: 0, // Will be overridden by actual position
    };
    const xPos = xPosition.trim() !== '' ? parseFloat(xPosition) : undefined;
    onAddFrame(frame, xPos);
    setXPosition(''); // Reset after adding
  };

  const handleAddCornerFrame = () => {
    if (!canPlaceCornerFrame(frames, cornerOrientation)) {
      return;
    }
    
    const frame: Omit<CornerFrame, 'id'> = {
      type: 'corner',
      orientation: cornerOrientation,
      height,
      depth,
      color,
      x: 0, // Will be overridden by actual position
    };
    const xPos = xPosition.trim() !== '' ? parseFloat(xPosition) : undefined;
    onAddFrame(frame, xPos);
    setXPosition(''); // Reset after adding
  };

  const handleDragStart = (index: number) => {
    setDraggedIndex(index);
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    setDragOverIndex(index);
  };

  const handleDragLeave = () => {
    setDragOverIndex(null);
  };

  const handleDrop = (e: React.DragEvent, dropIndex: number) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === dropIndex) {
      setDraggedIndex(null);
      setDragOverIndex(null);
      return;
    }

    const reorderedFrames = [...frames];
    const [draggedFrame] = reorderedFrames.splice(draggedIndex, 1);
    reorderedFrames.splice(dropIndex, 0, draggedFrame);

    onReorderFrames(reorderedFrames.map(f => f.id));
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Add Frames</CardTitle>
          <p className="text-sm text-muted-foreground">
            Build your wardrobe by adding frames
          </p>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="regular">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="regular" data-testid="tab-regular-frame">Regular</TabsTrigger>
              <TabsTrigger value="corner" data-testid="tab-corner-frame">Corner</TabsTrigger>
            </TabsList>
            
            <TabsContent value="regular" className="space-y-4 mt-4">
              <div className="space-y-2">
                <Label>Width</Label>
                <RadioGroup value={regularWidth.toString()} onValueChange={(v) => setRegularWidth(Number(v) as Width)}>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="50" id="width-50" data-testid="radio-width-50" />
                    <Label htmlFor="width-50">50 cm (19 5/8")</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="75" id="width-75" data-testid="radio-width-75" />
                    <Label htmlFor="width-75">75 cm (29 1/2")</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="100" id="width-100" data-testid="radio-width-100" />
                    <Label htmlFor="width-100">100 cm (39 3/8")</Label>
                  </div>
                </RadioGroup>
              </div>

              <div className="space-y-2">
                <Label>Height</Label>
                <RadioGroup value={height.toString()} onValueChange={(v) => setHeight(Number(v) as Height)}>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="201" id="height-201" data-testid="radio-height-201" />
                    <Label htmlFor="height-201">201 cm (79 1/8")</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="236" id="height-236" data-testid="radio-height-236" />
                    <Label htmlFor="height-236">236 cm (92 7/8")</Label>
                  </div>
                </RadioGroup>
              </div>

              <div className="space-y-2">
                <Label>Depth</Label>
                <RadioGroup value={depth.toString()} onValueChange={(v) => setDepth(Number(v) as Depth)}>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="35" id="depth-35" data-testid="radio-depth-35" />
                    <Label htmlFor="depth-35">35 cm (13 3/4")</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="58" id="depth-58" data-testid="radio-depth-58" />
                    <Label htmlFor="depth-58">58 cm (22 7/8")</Label>
                  </div>
                </RadioGroup>
              </div>

              <div className="space-y-2">
                <Label>Color</Label>
                <RadioGroup value={color} onValueChange={(v) => setColor(v as any)}>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="white" id="color-white" data-testid="radio-color-white" />
                    <Label htmlFor="color-white">White</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="beige" id="color-beige" data-testid="radio-color-beige" />
                    <Label htmlFor="color-beige">Beige</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="gray" id="color-gray" data-testid="radio-color-gray" />
                    <Label htmlFor="color-gray">Gray</Label>
                  </div>
                </RadioGroup>
              </div>

              <div className="space-y-2">
                <Label htmlFor="x-position">X Position (cm)</Label>
                <Input
                  id="x-position"
                  type="number"
                  placeholder="Auto (next available)"
                  value={xPosition}
                  onChange={(e) => setXPosition(e.target.value)}
                  data-testid="input-x-position"
                  min="0"
                  step="1"
                />
                <p className="text-xs text-muted-foreground">
                  Leave empty to place next to existing frames
                </p>
              </div>

              <div className="flex justify-between items-center pt-4 border-t">
                <span className="font-semibold">Price:</span>
                <span className="text-lg font-bold" data-testid="text-regular-price">${regularPrice}</span>
              </div>

              <Button 
                onClick={handleAddRegularFrame} 
                className="w-full"
                data-testid="button-add-regular-frame"
              >
                Add Regular Frame
              </Button>
            </TabsContent>

            <TabsContent value="corner" className="space-y-4 mt-4">
              <div className="space-y-2">
                <Label>Orientation</Label>
                <RadioGroup value={cornerOrientation} onValueChange={(v) => setCornerOrientation(v as 'left' | 'right')}>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="left" id="orient-left" disabled={!canAddLeftCorner} data-testid="radio-orient-left" />
                    <Label htmlFor="orient-left" className={!canAddLeftCorner ? 'text-muted-foreground' : ''}>
                      Left {!canAddLeftCorner && '(already placed)'}
                    </Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="right" id="orient-right" disabled={!canAddRightCorner} data-testid="radio-orient-right" />
                    <Label htmlFor="orient-right" className={!canAddRightCorner ? 'text-muted-foreground' : ''}>
                      Right {!canAddRightCorner && '(already placed)'}
                    </Label>
                  </div>
                </RadioGroup>
              </div>

              <div className="space-y-2">
                <Label>Height</Label>
                <RadioGroup value={height.toString()} onValueChange={(v) => setHeight(Number(v) as Height)}>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="201" id="corner-height-201" data-testid="radio-corner-height-201" />
                    <Label htmlFor="corner-height-201">201 cm (79 1/8")</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="236" id="corner-height-236" data-testid="radio-corner-height-236" />
                    <Label htmlFor="corner-height-236">236 cm (92 7/8")</Label>
                  </div>
                </RadioGroup>
              </div>

              <div className="space-y-2">
                <Label>Depth</Label>
                <RadioGroup value={depth.toString()} onValueChange={(v) => setDepth(Number(v) as Depth)}>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="35" id="corner-depth-35" data-testid="radio-corner-depth-35" />
                    <Label htmlFor="corner-depth-35">35 cm (13 3/4")</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="58" id="corner-depth-58" data-testid="radio-corner-depth-58" />
                    <Label htmlFor="corner-depth-58">58 cm (22 7/8")</Label>
                  </div>
                </RadioGroup>
              </div>

              <div className="space-y-2">
                <Label>Color</Label>
                <RadioGroup value={color} onValueChange={(v) => setColor(v as any)}>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="white" id="corner-color-white" data-testid="radio-corner-color-white" />
                    <Label htmlFor="corner-color-white">White</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="beige" id="corner-color-beige" data-testid="radio-corner-color-beige" />
                    <Label htmlFor="corner-color-beige">Beige</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="gray" id="corner-color-gray" data-testid="radio-corner-color-gray" />
                    <Label htmlFor="corner-color-gray">Gray</Label>
                  </div>
                </RadioGroup>
              </div>

              <div className="space-y-2">
                <Label htmlFor="corner-x-position">X Position (cm)</Label>
                <Input
                  id="corner-x-position"
                  type="number"
                  placeholder="Auto (next available)"
                  value={xPosition}
                  onChange={(e) => setXPosition(e.target.value)}
                  data-testid="input-corner-x-position"
                  min="0"
                  step="1"
                />
                <p className="text-xs text-muted-foreground">
                  Leave empty to place next to existing frames
                </p>
              </div>

              <div className="flex justify-between items-center pt-4 border-t">
                <span className="font-semibold">Price:</span>
                <span className="text-lg font-bold" data-testid="text-corner-price">${cornerPrice}</span>
              </div>

              <Button 
                onClick={handleAddCornerFrame} 
                className="w-full"
                disabled={!canPlaceCornerFrame(frames, cornerOrientation)}
                data-testid="button-add-corner-frame"
              >
                Add Corner Frame
              </Button>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {frames.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Current Frames ({frames.length})</CardTitle>
            <p className="text-xs text-muted-foreground mt-1">
              Drag to reorder
            </p>
          </CardHeader>
          <CardContent className="space-y-2">
            {frames.map((frame, idx) => (
              <div
                key={frame.id}
                draggable
                onDragStart={() => handleDragStart(idx)}
                onDragOver={(e) => handleDragOver(e, idx)}
                onDragLeave={handleDragLeave}
                onDrop={(e) => handleDrop(e, idx)}
                onDragEnd={handleDragEnd}
                className={`flex items-center justify-between p-3 border rounded-lg cursor-move transition-all ${
                  selectedFrameId === frame.id ? 'border-primary bg-primary/5' : ''
                } ${
                  draggedIndex === idx ? 'opacity-50' : ''
                } ${
                  dragOverIndex === idx && draggedIndex !== idx ? 'border-primary border-2 bg-primary/10' : ''
                }`}
                onClick={() => onSelectFrame(frame.id)}
                data-testid={`frame-item-${idx}`}
              >
                <div className="flex items-center gap-2">
                  <Badge variant="secondary">
                    {frame.type === 'regular' ? `${frame.width}cm` : 'Corner'}
                  </Badge>
                  <span className="text-sm">
                    H:{frame.height} D:{frame.depth} {frame.color}
                  </span>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemoveFrame(frame.id);
                  }}
                  data-testid={`button-remove-frame-${idx}`}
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
