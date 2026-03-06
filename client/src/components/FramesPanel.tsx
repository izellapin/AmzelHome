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
import { getCornerFrameWidth } from "@shared/schema";
import { canPlaceCornerFrame } from "@shared/buildState";
import { useCatalog } from "@/lib/catalogContext";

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
  onApplyColorToAll?: (color: string) => void;
  onUpdateFrameColor?: (frameId: string, color: string) => void;
  /** Room width limit in cm — when provided, add buttons are blocked when the front wall would overflow */
  roomWidth?: number;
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
  onApplyColorToAll,
  onUpdateFrameColor,
  roomWidth,
}: FramesPanelProps) {
  const { colors: catalogColors } = useCatalog();
  const frameColors = catalogColors.filter(c => c.appliesTo.includes('frames'));

  const [regularWidth, setRegularWidth] = useState<Width>(100);
  const [cornerOrientation, setCornerOrientation] = useState<'left' | 'right'>('left');
  const [color, setColor] = useState<string>('white');
  const [showFrameOptions, setShowFrameOptions] = useState(false);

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

  const colorModifier = frameColors.find(c => c.id === color)?.priceModifier ?? 0;
  const regularPrice = FRAME_PRICES[regularWidth][globalHeight][globalDepth] + colorModifier;
  const cornerPrice = CORNER_FRAME_PRICES[globalHeight][globalDepth] + colorModifier;

  const canAddLeftCorner = canPlaceCornerFrame(frames, 'left');
  const canAddRightCorner = canPlaceCornerFrame(frames, 'right');

  // Front-wall occupied width: sum of all frames NOT on left/right side walls.
  // Corner frames contribute 53 + depth cm on the front wall.
  const frontWallWidth = frames
    .filter(f => f.wall !== 'left-side' && f.wall !== 'right-side')
    .reduce((sum, f) => sum + (f.type === 'regular' ? (f as RegularFrame).width : getCornerFrameWidth(f.depth)), 0);

  const hasRoomLimit = roomWidth != null && roomWidth > 0;
  const remainingSpace = hasRoomLimit ? Math.max(0, roomWidth! - frontWallWidth) : Infinity;

  // Only enforce limit for frames that go on the front wall
  const isAddingToFront = effectiveTargetWall === 'front';
  const canAddRegularBySpace = !isAddingToFront || !hasRoomLimit || regularWidth <= remainingSpace;
  const canAddCornerBySpace = !hasRoomLimit || getCornerFrameWidth(globalDepth) <= remainingSpace;
  const canAddCornerFrame = canPlaceCornerFrame(frames, cornerOrientation) && canAddCornerBySpace;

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
          <CardTitle>Add Frames</CardTitle>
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
        <CardContent className="space-y-5">
          {!showFrameOptions ? (
            <>
              {/* Phase 1: Height, Depth, Color */}
              <div className="space-y-2">
                <Label>Height</Label>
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
                <Label>Depth</Label>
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

              <div className="space-y-2">
                <Label>Color</Label>
                <RadioGroup value={color} onValueChange={setColor}>
                  {frameColors.map(c => (
                    <div key={c.id} className="flex items-center space-x-2">
                      <RadioGroupItem value={c.id} id={`color-${c.id}`} data-testid={`radio-color-${c.id}`} />
                      <Label htmlFor={`color-${c.id}`} className="flex items-center gap-2">
                        <span
                          className="inline-block w-4 h-4 rounded-full border border-border"
                          style={{ background: c.hex }}
                        />
                        {c.name}
                        {c.priceModifier !== 0 && (
                          <span className="text-xs text-muted-foreground">
                            {c.priceModifier > 0 ? `+€${c.priceModifier}` : `-€${Math.abs(c.priceModifier)}`}
                          </span>
                        )}
                      </Label>
                    </div>
                  ))}
                </RadioGroup>
              </div>

              {frames.length > 0 && onApplyColorToAll && (
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => onApplyColorToAll(color)}
                  data-testid="button-apply-color-to-all"
                >
                  Apply color to all frames
                </Button>
              )}

              <Button className="w-full" onClick={() => setShowFrameOptions(true)}>
                Select Frame Width
              </Button>
            </>
          ) : (
            <>
              {/* Summary of chosen settings + change link */}
              <div className="flex items-center justify-between p-3 bg-muted/50 rounded-md text-sm">
                <span className="text-muted-foreground font-mono">
                  H{globalHeight} · D{globalDepth} · <span className="capitalize">{color}</span>
                </span>
                <button
                  onClick={() => setShowFrameOptions(false)}
                  className="text-xs text-primary underline underline-offset-2"
                >
                  Change
                </button>
              </div>

          {hasRoomLimit && (
            <div className="flex items-center justify-between text-xs px-1 -mt-1">
              <span className="text-muted-foreground">Front wall remaining:</span>
              <span
                className={remainingSpace <= 0 ? 'text-destructive font-semibold' : 'font-mono text-muted-foreground'}
                data-testid="text-remaining-space"
              >
                {remainingSpace <= 0 ? 'Full' : `${remainingSpace} cm`}
              </span>
            </div>
          )}

          <div className="border-t pt-4">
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

                <div className="flex items-center justify-between p-3 bg-muted/50 rounded-md text-sm">
                  <span className="font-mono text-muted-foreground">{regularWidth}×{globalHeight}×{globalDepth}cm</span>
                  <span className="font-bold" data-testid="text-regular-price">€{regularPrice}</span>
                </div>

                <Button
                  onClick={handleAddRegularFrame}
                  className="w-full"
                  disabled={!canAddRegularBySpace}
                  data-testid="button-add-regular-frame"
                >
                  Add {effectiveTargetWall === 'left-side' ? 'Left Side' : effectiveTargetWall === 'right-side' ? 'Right Side' : 'Regular'} Frame
                </Button>
                {hasRoomLimit && isAddingToFront && !canAddRegularBySpace && (
                  <p className="text-xs text-destructive text-center" data-testid="text-regular-no-space">
                    Not enough space — only {remainingSpace} cm remaining
                  </p>
                )}
              </TabsContent>

              <TabsContent value="corner" className="space-y-4 mt-4">
                <div className="flex items-start gap-2 p-3 bg-muted/50 rounded-md">
                  <Info className="h-4 w-4 mt-0.5 text-muted-foreground flex-shrink-0" />
                  <p className="text-xs text-muted-foreground">
                    Corner frames have a standard width of {getCornerFrameWidth(globalDepth)} cm ({53} cm face + {globalDepth} cm depth)
                  </p>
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

                <div className="flex items-center justify-between p-3 bg-muted/50 rounded-md text-sm">
                  <span className="font-mono text-muted-foreground">{getCornerFrameWidth(globalDepth)}×{globalHeight}×{globalDepth}cm</span>
                  <span className="font-bold" data-testid="text-corner-price">€{cornerPrice}</span>
                </div>

                <Button
                  onClick={handleAddCornerFrame}
                  className="w-full"
                  disabled={!canAddCornerFrame}
                  data-testid="button-add-corner-frame"
                >
                  Add Corner Frame
                </Button>
                {hasRoomLimit && !canAddCornerBySpace && (
                  <p className="text-xs text-destructive text-center" data-testid="text-corner-no-space">
                    Not enough space — only {remainingSpace} cm remaining
                  </p>
                )}
              </TabsContent>
            </Tabs>
          </div>
            </>
          )}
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
                    <div className="flex items-center gap-2 flex-1 min-w-0">
                      {draggable
                        ? <GripVertical className="h-4 w-4 text-muted-foreground shrink-0" />
                        : <Lock className="h-4 w-4 text-muted-foreground shrink-0" />
                      }
                      <div className="flex flex-col gap-1.5 min-w-0">
                        <div className="flex items-center gap-2">
                          <Badge variant="secondary">
                            {frame.type === 'regular' ? `${frame.width}cm` : `Corner ${(frame as CornerFrame).orientation}`}
                          </Badge>
                          <span className="text-sm text-muted-foreground">
                            H:{frame.height} D:{frame.depth}
                          </span>
                        </div>
                        {onUpdateFrameColor && frameColors.length > 0 && (
                          <div className="flex items-center gap-1.5 flex-wrap" onClick={(e) => e.stopPropagation()}>
                            {frameColors.map(c => (
                              <button
                                key={c.id}
                                title={c.name}
                                onClick={() => onUpdateFrameColor(frame.id, c.id)}
                                className={`w-4 h-4 rounded-full border-2 transition-all shrink-0 ${
                                  frame.color === c.id ? 'border-primary scale-125' : 'border-border hover:border-primary/60'
                                }`}
                                style={{ background: c.hex }}
                                data-testid={`frame-color-swatch-${frame.id}-${c.id}`}
                              />
                            ))}
                          </div>
                        )}
                      </div>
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
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <GripVertical className="h-4 w-4 text-muted-foreground shrink-0" />
                        <div className="flex flex-col gap-1.5 min-w-0">
                          <div className="flex items-center gap-2">
                            <Badge variant="secondary">{frame.type === 'regular' ? `${frame.width}cm` : 'Corner'}</Badge>
                            <span className="text-sm text-muted-foreground">H:{frame.height} D:{frame.depth}</span>
                          </div>
                          {onUpdateFrameColor && frameColors.length > 0 && (
                            <div className="flex items-center gap-1.5 flex-wrap" onClick={(e) => e.stopPropagation()}>
                              {frameColors.map(c => (
                                <button
                                  key={c.id}
                                  title={c.name}
                                  onClick={() => onUpdateFrameColor(frame.id, c.id)}
                                  className={`w-4 h-4 rounded-full border-2 transition-all shrink-0 ${
                                    frame.color === c.id ? 'border-primary scale-125' : 'border-border hover:border-primary/60'
                                  }`}
                                  style={{ background: c.hex }}
                                  data-testid={`frame-color-swatch-${frame.id}-${c.id}`}
                                />
                              ))}
                            </div>
                          )}
                        </div>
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
