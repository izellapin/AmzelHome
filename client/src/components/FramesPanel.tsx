import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Trash2, Info, GripVertical, Lock } from "lucide-react";
import type { Frame, RegularFrame, CornerFrame, Width, Height, Depth } from "@shared/schema";
import { FRAME_PRICES, CORNER_FRAME_PRICES } from "@shared/pricing";
import { CORNER_FRAME_WIDTH } from "@shared/schema";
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
  onMoveFrameWall?: (frameId: string, targetWall: 'front' | 'left-side' | 'right-side') => void;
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
  onMoveFrameWall,
  onUpdateGlobalDimensions,
}: FramesPanelProps) {
  const [regularWidth, setRegularWidth] = useState<Width>(100);
  const [cornerOrientation, setCornerOrientation] = useState<'left' | 'right'>('left');
  const [color, setColor] = useState<'white' | 'beige' | 'gray' | 'dark-gray'>('white');

  const [targetWall, setTargetWall] = useState<'front' | 'left-side' | 'right-side'>('front');
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [dragSection, setDragSection] = useState<'front' | 'right-side' | 'left-side' | null>(null);
  const [sectionDragOver, setSectionDragOver] = useState<'front' | 'right-side' | 'left-side' | null>(null);

  const leftCorner = frames.find(f => f.type === 'corner' && (f as CornerFrame).orientation === 'left');
  const rightCorner = frames.find(f => f.type === 'corner' && (f as CornerFrame).orientation === 'right');
  const hasLeftCorner = !!leftCorner;
  const hasRightCorner = !!rightCorner;
  const frontRegular = frames.filter(f => f.type === 'regular' && f.wall !== 'left-side' && f.wall !== 'right-side').sort((a, b) => a.x - b.x);
  const rightSideWall = frames.filter(f => f.wall === 'right-side').sort((a, b) => a.x - b.x);
  const leftSideWall = frames.filter(f => f.wall === 'left-side').sort((a, b) => a.x - b.x);

  // Revert targetWall if its corner was removed
  const effectiveTargetWall: 'front' | 'left-side' | 'right-side' =
    (targetWall === 'right-side' && !hasRightCorner) || (targetWall === 'left-side' && !hasLeftCorner)
      ? 'front'
      : targetWall;

  const clearDrag = () => {
    setDraggedId(null); setDragOverId(null); setDragSection(null); setSectionDragOver(null);
  };

  const handleListDragStart = (e: React.DragEvent, frameId: string, section: 'front' | 'right-side' | 'left-side') => {
    setDraggedId(frameId);
    setDragSection(section);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleListDragOver = (e: React.DragEvent, frameId: string) => {
    e.preventDefault();
    e.stopPropagation(); // prevent section-level handler from firing simultaneously
    e.dataTransfer.dropEffect = 'move';
    if (frameId !== dragOverId) setDragOverId(frameId);
    setSectionDragOver(null);
  };

  const handleListDrop = (e: React.DragEvent, targetId: string, targetSection: 'front' | 'right-side' | 'left-side') => {
    e.preventDefault();
    if (!draggedId || draggedId === targetId) { clearDrag(); return; }

    if (dragSection === targetSection) {
      // Same-section reorder
      const sectionFrames =
        targetSection === 'front' ? [...frontRegular]
        : targetSection === 'right-side' ? [...rightSideWall]
        : [...leftSideWall];
      const fromIdx = sectionFrames.findIndex(f => f.id === draggedId);
      const toIdx = sectionFrames.findIndex(f => f.id === targetId);
      if (fromIdx === -1 || toIdx === -1) { clearDrag(); return; }
      const reordered = [...sectionFrames];
      const [moved] = reordered.splice(fromIdx, 1);
      reordered.splice(toIdx, 0, moved);
      const newOrder = [
        ...(leftCorner ? [leftCorner.id] : []),
        ...(targetSection === 'front' ? reordered : frontRegular).map(f => f.id),
        ...(rightCorner ? [rightCorner.id] : []),
        ...(targetSection === 'right-side' ? reordered : rightSideWall).map(f => f.id),
        ...(targetSection === 'left-side' ? reordered : leftSideWall).map(f => f.id),
      ];
      onReorderFrames(newOrder);
    } else {
      // Cross-wall move
      const draggedFrame = frames.find(f => f.id === draggedId);
      if (!draggedFrame || draggedFrame.type !== 'regular') { clearDrag(); return; }
      if (targetSection === 'right-side' && !hasRightCorner) { clearDrag(); return; }
      if (targetSection === 'left-side' && !hasLeftCorner) { clearDrag(); return; }
      if (onMoveFrameWall) onMoveFrameWall(draggedId, targetSection);
    }
    clearDrag();
  };

  const handleSectionDragOver = (e: React.DragEvent, section: 'front' | 'right-side' | 'left-side') => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragSection !== section) setSectionDragOver(section);
  };

  const handleSectionDrop = (e: React.DragEvent, targetSection: 'front' | 'right-side' | 'left-side') => {
    e.preventDefault();
    if (!draggedId || dragSection === targetSection) { clearDrag(); return; }
    const draggedFrame = frames.find(f => f.id === draggedId);
    if (!draggedFrame || draggedFrame.type !== 'regular') { clearDrag(); return; }
    if (targetSection === 'right-side' && !hasRightCorner) { clearDrag(); return; }
    if (targetSection === 'left-side' && !hasLeftCorner) { clearDrag(); return; }
    if (onMoveFrameWall) onMoveFrameWall(draggedId, targetSection);
    clearDrag();
  };

  const handleListDragEnd = () => { clearDrag(); };

  const regularPrice = FRAME_PRICES[regularWidth][globalHeight][globalDepth];
  const cornerPrice = CORNER_FRAME_PRICES[globalHeight][globalDepth];

  const canAddLeftCorner = canPlaceCornerFrame(frames, 'left');
  const canAddRightCorner = canPlaceCornerFrame(frames, 'right');

  const handleAddRegularFrame = () => {
    const wall = effectiveTargetWall !== 'front' ? effectiveTargetWall : undefined;
    const frame: Omit<RegularFrame, 'id'> = {
      type: 'regular',
      width: regularWidth,
      height: globalHeight,
      depth: globalDepth,
      color,
      x: 0,
      ...(wall ? { wall } : {}),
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
                <RadioGroup value={color} onValueChange={(v) => setColor(v as 'white' | 'beige' | 'gray' | 'dark-gray')}>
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
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="dark-gray" id="color-dark-gray" data-testid="radio-color-dark-gray" />
                    <Label htmlFor="color-dark-gray">Dark Gray</Label>
                  </div>
                </RadioGroup>
              </div>

              {(hasLeftCorner || hasRightCorner) && (
                <div className="space-y-2">
                  <Label>Target Wall</Label>
                  <RadioGroup value={effectiveTargetWall} onValueChange={(v) => setTargetWall(v as typeof targetWall)}>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="front" id="wall-front" />
                      <Label htmlFor="wall-front">Front wall</Label>
                    </div>
                    {hasLeftCorner && (
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem value="left-side" id="wall-left-side" />
                        <Label htmlFor="wall-left-side">Left side wall</Label>
                      </div>
                    )}
                    {hasRightCorner && (
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem value="right-side" id="wall-right-side" />
                        <Label htmlFor="wall-right-side">Right side wall</Label>
                      </div>
                    )}
                  </RadioGroup>
                </div>
              )}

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
                Add {effectiveTargetWall === 'left-side' ? 'Left Side' : effectiveTargetWall === 'right-side' ? 'Right Side' : 'Regular'} Frame
              </Button>
            </TabsContent>

            <TabsContent value="corner" className="space-y-4 mt-4">
              <div className="p-3 bg-muted/50 rounded-md mb-4">
                <div className="flex items-start gap-2">
                  <Info className="h-4 w-4 mt-0.5 text-muted-foreground flex-shrink-0" />
                  <p className="text-xs text-muted-foreground">
                    Corner frames have a standard width of {CORNER_FRAME_WIDTH}cm (39 3/8")
                  </p>
                </div>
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
                <RadioGroup value={color} onValueChange={(v) => setColor(v as 'white' | 'beige' | 'gray' | 'dark-gray')}>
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
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="dark-gray" id="corner-color-dark-gray" data-testid="radio-corner-color-dark-gray" />
                    <Label htmlFor="corner-color-dark-gray">Dark Gray</Label>
                  </div>
                </RadioGroup>
              </div>

              <div className="p-3 bg-muted/50 rounded-md space-y-1">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Dimensions:</span>
                  <span className="font-mono">{CORNER_FRAME_WIDTH}×{globalHeight}×{globalDepth}cm</span>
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
              Drag to reorder — drag between sections to move walls
            </p>
          </CardHeader>
          <CardContent className="space-y-2">
            {/* Front wall — accepts cross-section drops */}
            <div
              onDragOver={(e) => handleSectionDragOver(e, 'front')}
              onDragLeave={() => setSectionDragOver(null)}
              onDrop={(e) => handleSectionDrop(e, 'front')}
              className={`rounded-lg transition-colors ${sectionDragOver === 'front' ? 'bg-primary/5 ring-1 ring-primary/30' : ''}`}
            >
              {[
                ...(leftCorner ? [{ frame: leftCorner, draggable: false, section: 'front' as const }] : []),
                ...frontRegular.map(f => ({ frame: f, draggable: true, section: 'front' as const })),
                ...(rightCorner ? [{ frame: rightCorner, draggable: false, section: 'front' as const }] : []),
              ].map(({ frame, draggable, section }) => {
                const idx = frames.findIndex(f => f.id === frame.id);
                const isDragging = draggedId === frame.id;
                const isDragOver = dragOverId === frame.id;
                return (
                  <div
                    key={frame.id}
                    className={`flex items-center justify-between p-3 border rounded-lg transition-all hover-elevate mb-1 ${
                      draggable ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
                    } ${selectedFrameId === frame.id ? 'border-primary bg-primary/5' : ''} ${
                      isDragging ? 'opacity-40' : ''
                    } ${isDragOver ? 'border-2 border-primary bg-primary/10' : ''}`}
                    draggable={draggable}
                    onDragStart={draggable ? (e) => handleListDragStart(e, frame.id, section) : undefined}
                    onDragOver={(e) => handleListDragOver(e, frame.id)}
                    onDrop={(e) => handleListDrop(e, frame.id, section)}
                    onDragEnd={handleListDragEnd}
                    onClick={() => onSelectFrame(frame.id)}
                    data-testid={`frame-item-${idx}`}
                  >
                    <div className="flex items-center gap-2">
                      {draggable
                        ? <GripVertical className="h-4 w-4 text-muted-foreground shrink-0" />
                        : <Lock className="h-4 w-4 text-muted-foreground shrink-0" />
                      }
                      <Badge variant="secondary">
                        {frame.type === 'regular' ? `${frame.width}cm` : `Corner ${(frame as CornerFrame).orientation}`}
                      </Badge>
                      <span className="text-sm">
                        H:{frame.height} D:{frame.depth} {frame.color}
                      </span>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 shrink-0"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveFrame(frame.id);
                      }}
                      data-testid={`button-remove-frame-${idx}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                );
              })}
            </div>

            {/* Side wall sections — shown when the corner exists, even if empty */}
            {([
              { label: 'Right side wall', sideFrames: rightSideWall, section: 'right-side' as const, hasCorner: hasRightCorner },
              { label: 'Left side wall', sideFrames: leftSideWall, section: 'left-side' as const, hasCorner: hasLeftCorner },
            ]).map(({ label, sideFrames, section, hasCorner }) => hasCorner && (
              <div
                key={section}
                onDragOver={(e) => handleSectionDragOver(e, section)}
                onDragLeave={() => setSectionDragOver(null)}
                onDrop={(e) => handleSectionDrop(e, section)}
                className={`rounded-lg transition-colors pt-1 ${sectionDragOver === section ? 'bg-primary/5 ring-1 ring-primary/30' : ''}`}
              >
                <p className="text-xs font-medium text-muted-foreground pl-1 pb-1">{label}</p>
                {sideFrames.length === 0 ? (
                  <div className="border border-dashed rounded-lg p-3 text-xs text-muted-foreground text-center">
                    Drop a frame here to move it to this wall
                  </div>
                ) : sideFrames.map(frame => {
                  const idx = frames.findIndex(f => f.id === frame.id);
                  const isDragging = draggedId === frame.id;
                  const isDragOver = dragOverId === frame.id;
                  return (
                    <div
                      key={frame.id}
                      className={`flex items-center justify-between p-3 border rounded-lg transition-all hover-elevate cursor-grab active:cursor-grabbing mb-1 ${
                        selectedFrameId === frame.id ? 'border-primary bg-primary/5' : ''
                      } ${isDragging ? 'opacity-40' : ''} ${isDragOver ? 'border-2 border-primary bg-primary/10' : ''}`}
                      draggable
                      onDragStart={(e) => handleListDragStart(e, frame.id, section)}
                      onDragOver={(e) => handleListDragOver(e, frame.id)}
                      onDrop={(e) => handleListDrop(e, frame.id, section)}
                      onDragEnd={handleListDragEnd}
                      onClick={() => onSelectFrame(frame.id)}
                      data-testid={`frame-item-${idx}`}
                    >
                      <div className="flex items-center gap-2">
                        <GripVertical className="h-4 w-4 text-muted-foreground shrink-0" />
                        <Badge variant="secondary">{frame.type === 'regular' ? `${frame.width}cm` : 'Corner'}</Badge>
                        <span className="text-sm">H:{frame.height} D:{frame.depth} {frame.color}</span>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 shrink-0"
                        onClick={(e) => { e.stopPropagation(); onRemoveFrame(frame.id); }}
                        data-testid={`button-remove-frame-${idx}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  );
                })}
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
