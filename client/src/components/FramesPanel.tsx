import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Trash2, Info } from "lucide-react";
import type { Frame, RegularFrame, CornerFrame, Width, Height, Depth } from "@shared/schema";
import { FRAME_PRICES, CORNER_FRAME_PRICES } from "@shared/pricing";
import { canPlaceCornerFrame } from "@shared/buildState";

interface FramesPanelProps {
  frames: Frame[];
  selectedFrameId?: string;
  globalHeight: Height;
  globalDepth: Depth;
  onAddFrame: (frame: Omit<Frame, 'id'>) => void;
  onRemoveFrame: (frameId: string) => void;
  onSelectFrame: (frameId: string) => void;
  onReorderFrames: (frameIds: string[]) => void;
  onUpdateGlobalDimensions: (height?: number, depth?: number) => void;
}

export default function FramesPanel({
  frames,
  selectedFrameId,
  globalHeight,
  globalDepth,
  onAddFrame,
  onRemoveFrame,
  onSelectFrame,
  onReorderFrames,
  onUpdateGlobalDimensions,
}: FramesPanelProps) {
  const [regularWidth, setRegularWidth] = useState<Width>(100);
  const [cornerWidth, setCornerWidth] = useState<Width>(100);
  const [cornerOrientation, setCornerOrientation] = useState<'left' | 'right'>('left');
  const [color, setColor] = useState<'white' | 'beige' | 'gray'>('white');

  const regularPrice = FRAME_PRICES[regularWidth][globalHeight][globalDepth];
  const cornerPrice = CORNER_FRAME_PRICES[globalHeight][globalDepth];

  const canAddLeftCorner = canPlaceCornerFrame(frames, 'left');
  const canAddRightCorner = canPlaceCornerFrame(frames, 'right');

  const handleAddRegularFrame = () => {
    const frame: Omit<RegularFrame, 'id'> = {
      type: 'regular',
      width: regularWidth,
      height: globalHeight,
      depth: globalDepth,
      color,
      x: 0,
    };
    onAddFrame(frame);
  };

  const handleAddCornerFrame = () => {
    if (!canPlaceCornerFrame(frames, cornerOrientation)) {
      return;
    }
    
    const frame: Omit<CornerFrame, 'id'> = {
      type: 'corner',
      orientation: cornerOrientation,
      width: cornerWidth,
      height: globalHeight,
      depth: globalDepth,
      color,
      x: 0,
    };
    onAddFrame(frame);
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Global Dimensions</CardTitle>
          <p className="text-sm text-muted-foreground">
            Height and depth apply to all frames
          </p>
          {frames.length > 0 && (
            <div className="flex items-start gap-2 p-2 mt-2 bg-blue-50 dark:bg-blue-950/20 rounded-md">
              <Info className="h-4 w-4 mt-0.5 text-blue-600 dark:text-blue-400 flex-shrink-0" />
              <p className="text-xs text-blue-900 dark:text-blue-200">
                Changing height/depth will update all {frames.length} existing frame{frames.length > 1 ? 's' : ''}
              </p>
            </div>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Height (all frames)</Label>
            <RadioGroup 
              value={globalHeight.toString()} 
              onValueChange={(v) => onUpdateGlobalDimensions(Number(v), undefined)}
            >
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="201" id="global-height-201" data-testid="radio-global-height-201" />
                <Label htmlFor="global-height-201">201 cm (79 1/8")</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="236" id="global-height-236" data-testid="radio-global-height-236" />
                <Label htmlFor="global-height-236">236 cm (92 7/8")</Label>
              </div>
            </RadioGroup>
          </div>

          <div className="space-y-2">
            <Label>Depth (all frames)</Label>
            <RadioGroup 
              value={globalDepth.toString()} 
              onValueChange={(v) => onUpdateGlobalDimensions(undefined, Number(v))}
            >
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="35" id="global-depth-35" data-testid="radio-global-depth-35" />
                <Label htmlFor="global-depth-35">35 cm (13 3/4")</Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="58" id="global-depth-58" data-testid="radio-global-depth-58" />
                <Label htmlFor="global-depth-58">58 cm (22 7/8")</Label>
              </div>
            </RadioGroup>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Add Frames</CardTitle>
          <p className="text-sm text-muted-foreground">
            Choose frame type and color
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
                <RadioGroup 
                  value={regularWidth.toString()} 
                  onValueChange={(v) => setRegularWidth(Number(v) as Width)}
                >
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="50" id="regular-width-50" data-testid="radio-regular-width-50" />
                    <Label htmlFor="regular-width-50">50 cm (19 5/8")</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="75" id="regular-width-75" data-testid="radio-regular-width-75" />
                    <Label htmlFor="regular-width-75">75 cm (29 1/2")</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="100" id="regular-width-100" data-testid="radio-regular-width-100" />
                    <Label htmlFor="regular-width-100">100 cm (39 3/8")</Label>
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

              <div className="p-3 bg-muted/50 rounded-md space-y-1">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Dimensions:</span>
                  <span className="font-mono">{regularWidth}×{globalHeight}×{globalDepth}cm</span>
                </div>
                <div className="flex justify-between items-center pt-2 border-t border-border/50">
                  <span className="font-semibold">Price:</span>
                  <span className="text-lg font-bold" data-testid="text-regular-price">${regularPrice}</span>
                </div>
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
                <Label>Width</Label>
                <RadioGroup 
                  value={cornerWidth.toString()} 
                  onValueChange={(v) => setCornerWidth(Number(v) as Width)}
                >
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="50" id="corner-width-50" data-testid="radio-corner-width-50" />
                    <Label htmlFor="corner-width-50">50 cm (19 5/8")</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="75" id="corner-width-75" data-testid="radio-corner-width-75" />
                    <Label htmlFor="corner-width-75">75 cm (29 1/2")</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="100" id="corner-width-100" data-testid="radio-corner-width-100" />
                    <Label htmlFor="corner-width-100">100 cm (39 3/8")</Label>
                  </div>
                </RadioGroup>
              </div>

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

              <div className="p-3 bg-muted/50 rounded-md space-y-1">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Dimensions:</span>
                  <span className="font-mono">{cornerWidth}×{globalHeight}×{globalDepth}cm</span>
                </div>
                <div className="flex justify-between items-center pt-2 border-t border-border/50">
                  <span className="font-semibold">Price:</span>
                  <span className="text-lg font-bold" data-testid="text-corner-price">${cornerPrice}</span>
                </div>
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
              Drag frames in 3D preview to reposition
            </p>
          </CardHeader>
          <CardContent className="space-y-2">
            {frames.map((frame, idx) => (
              <div
                key={frame.id}
                className={`flex items-center justify-between p-3 border rounded-lg cursor-pointer transition-all hover-elevate ${
                  selectedFrameId === frame.id ? 'border-primary bg-primary/5' : ''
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
