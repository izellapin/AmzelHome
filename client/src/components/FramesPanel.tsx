import { useState, useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Trash2, Info, GripVertical, Lock } from "lucide-react";
import type { Frame, RegularFrame, CornerFrame, Width, Height, Depth } from "@shared/schema";
import { FRAME_PRICES, CORNER_FRAME_PRICES } from "@shared/pricing";
import { getCornerFrameWidth } from "@shared/schema";
import { canPlaceCornerFrame } from "@shared/buildState";
import { useCatalog } from "@/lib/catalogContext";
import { cn } from "@/lib/utils";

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
      // For front, include corner frames so they appear in the list and can be dragged;
      // PaxConfigurator.handleReorderFrames will re-pin corners to the edges regardless.
      const frontAll = [
        ...(leftCorner ? [leftCorner] : []),
        ...frontRegular,
        ...(rightCorner ? [rightCorner] : []),
      ];
      const sectionFrames =
        targetSection === 'front' ? frontAll
        : targetSection === 'right-side' ? [...rightSideWall]
        : [...leftSideWall];
      const fromIdx = sectionFrames.findIndex(f => f.id === draggedId);
      const toIdx = sectionFrames.findIndex(f => f.id === targetId);
      if (fromIdx === -1 || toIdx === -1) { clearDrag(); return; }
      const reordered = [...sectionFrames];
      const [moved] = reordered.splice(fromIdx, 1);
      reordered.splice(toIdx, 0, moved);
      const newOrder = [
        ...(targetSection === 'front' ? reordered : frontAll).map(f => f.id),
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
  const cornerPrice = CORNER_FRAME_PRICES[globalHeight][globalDepth] + colorModifier;

  // Front-wall occupied width: sum of all frames NOT on left/right side walls.
  const frontWallWidth = frames
    .filter(f => f.wall !== 'left-side' && f.wall !== 'right-side')
    .reduce((sum, f) => sum + (f.type === 'regular' ? (f as RegularFrame).width : getCornerFrameWidth(f.depth)), 0);

  const hasRoomLimit = roomWidth != null && roomWidth > 0;
  const remainingSpace = hasRoomLimit ? Math.max(0, roomWidth! - frontWallWidth) : Infinity;

  const isAddingToFront = effectiveTargetWall === 'front';
  const canAddCornerBySpace = !hasRoomLimit || getCornerFrameWidth(globalDepth) <= remainingSpace;

  // Only show widths that actually fit — hide impossible options
  const availableWidths = useMemo((): Width[] => {
    const all: Width[] = [50, 75, 100];
    if (!isAddingToFront || !hasRoomLimit) return all;
    return all.filter(w => w <= remainingSpace);
  }, [isAddingToFront, hasRoomLimit, remainingSpace]);

  // Auto-correct selected width when available widths change
  useEffect(() => {
    if (availableWidths.length > 0 && !availableWidths.includes(regularWidth)) {
      setRegularWidth(availableWidths[availableWidths.length - 1]);
    }
  }, [availableWidths]); // eslint-disable-line react-hooks/exhaustive-deps

  // Only show corner orientations that can actually be placed
  const availableCornerOrientations = useMemo(() => {
    return (['left', 'right'] as const).filter(o => canPlaceCornerFrame(frames, o) && canAddCornerBySpace);
  }, [frames, canAddCornerBySpace]);

  const showCornerTab = availableCornerOrientations.length > 0;

  // Auto-correct corner orientation when available changes
  useEffect(() => {
    if (availableCornerOrientations.length > 0 && !availableCornerOrientations.includes(cornerOrientation)) {
      setCornerOrientation(availableCornerOrientations[0]);
    }
  }, [availableCornerOrientations]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleAddRegularFrame = () => {
    const frame: Omit<RegularFrame, 'id'> = {
      type: 'regular',
      width: regularWidth,
      height: globalHeight,
      depth: globalDepth,
      color,
      x: 0,
      wall: effectiveTargetWall,
    };
    onAddFrame(frame);
  };

  const handleAddCornerFrame = () => {
    if (!canPlaceCornerFrame(frames, cornerOrientation)) return;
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
    <div className="space-y-5">
      {/* ── Global settings ───────────────────────────── */}
      <div className="space-y-4">
        {/* Height */}
        <div className="space-y-2">
          <Label className="text-sm font-semibold">Height</Label>
          <div className="flex rounded-xl border p-1 gap-1">
            {([201, 236] as Height[]).map(h => (
              <button
                key={h}
                onClick={() => onUpdateGlobalDimensions(h, undefined)}
                data-testid={`radio-global-height-${h}`}
                className={cn(
                  "flex-1 rounded-lg py-2 px-3 text-sm font-medium transition-all",
                  globalHeight === h
                    ? "bg-foreground text-background shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {h} cm
              </button>
            ))}
          </div>
        </div>

        {/* Depth */}
        <div className="space-y-2">
          <Label className="text-sm font-semibold">Depth</Label>
          <div className="flex rounded-xl border p-1 gap-1">
            {([35, 58] as Depth[]).map(d => (
              <button
                key={d}
                onClick={() => onUpdateGlobalDimensions(undefined, d)}
                data-testid={`radio-global-depth-${d}`}
                className={cn(
                  "flex-1 rounded-lg py-2 px-3 text-sm font-medium transition-all",
                  globalDepth === d
                    ? "bg-foreground text-background shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {d} cm
              </button>
            ))}
          </div>
        </div>

        {/* Color */}
        <div className="space-y-2.5">
          <div className="flex items-baseline justify-between">
            <Label className="text-sm font-semibold">Color</Label>
            <span className="text-sm text-muted-foreground">
              {frameColors.find(c => c.id === color)?.name ?? color}
            </span>
          </div>
          <div className="flex gap-3">
            {frameColors.map(c => (
              <button
                key={c.id}
                title={c.name}
                onClick={() => setColor(c.id)}
                data-testid={`radio-color-${c.id}`}
                className={cn(
                  "w-10 h-10 rounded-full border-2 transition-all",
                  color === c.id
                    ? "border-foreground scale-110 shadow-md"
                    : "border-transparent hover:border-foreground/40 hover:scale-105"
                )}
                style={{ background: c.hex }}
              />
            ))}
          </div>
          {frames.length > 0 && onApplyColorToAll && (
            <button
              onClick={() => onApplyColorToAll(color)}
              data-testid="button-apply-color-to-all"
              className="text-xs text-primary underline underline-offset-2 hover:no-underline"
            >
              Apply to all frames
            </button>
          )}
        </div>

        {frames.length > 0 && (
          <div className="flex items-start gap-2 p-2.5 bg-blue-50 dark:bg-blue-950/20 rounded-lg">
            <Info className="h-3.5 w-3.5 mt-0.5 text-blue-500 flex-shrink-0" />
            <p className="text-xs text-blue-800 dark:text-blue-200">
              Height &amp; depth changes apply to all {frames.length} frame{frames.length > 1 ? 's' : ''}
            </p>
          </div>
        )}
      </div>

      <Separator />

      {/* ── Add Frame ─────────────────────────────────── */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-sm font-semibold">Add Frame</span>
          {hasRoomLimit && (
            <span
              className={cn(
                "text-xs tabular-nums",
                remainingSpace <= 0 ? "text-destructive font-semibold" : "text-muted-foreground"
              )}
              data-testid="text-remaining-space"
            >
              {remainingSpace <= 0 ? "Wall full" : `${remainingSpace} cm remaining`}
            </span>
          )}
        </div>

        {showCornerTab ? (
          <Tabs defaultValue="regular">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="regular" data-testid="tab-regular-frame">Regular</TabsTrigger>
              <TabsTrigger value="corner" data-testid="tab-corner-frame">Corner</TabsTrigger>
            </TabsList>

            <TabsContent value="regular" className="mt-4 space-y-4">
              <RegularFrameContent
                availableWidths={availableWidths}
                regularWidth={regularWidth}
                setRegularWidth={setRegularWidth}
                globalHeight={globalHeight}
                globalDepth={globalDepth}
                colorModifier={colorModifier}
                hasLeftCorner={hasLeftCorner}
                hasRightCorner={hasRightCorner}
                effectiveTargetWall={effectiveTargetWall}
                setTargetWall={setTargetWall}
                onAddFrame={handleAddRegularFrame}
              />
            </TabsContent>

            <TabsContent value="corner" className="mt-4 space-y-4">
              <CornerFrameContent
                availableOrientations={availableCornerOrientations}
                cornerOrientation={cornerOrientation}
                setCornerOrientation={setCornerOrientation}
                globalDepth={globalDepth}
                cornerPrice={cornerPrice}
                onAddFrame={handleAddCornerFrame}
              />
            </TabsContent>
          </Tabs>
        ) : (
          <RegularFrameContent
            availableWidths={availableWidths}
            regularWidth={regularWidth}
            setRegularWidth={setRegularWidth}
            globalHeight={globalHeight}
            globalDepth={globalDepth}
            colorModifier={colorModifier}
            hasLeftCorner={hasLeftCorner}
            hasRightCorner={hasRightCorner}
            effectiveTargetWall={effectiveTargetWall}
            setTargetWall={setTargetWall}
            onAddFrame={handleAddRegularFrame}
          />
        )}
      </div>

      {/* ── Current Frames ────────────────────────────── */}
      {frames.length > 0 && (
        <div className="space-y-3">
          <Separator />
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold">Your Frames ({frames.length})</span>
            <span className="text-xs text-muted-foreground">Drag to reorder</span>
          </div>
          <div className="space-y-1">
            {/* Front wall — accepts cross-section drops */}
            <div
              onDragOver={(e) => handleSectionDragOver(e, 'front')}
              onDragLeave={() => setSectionDragOver(null)}
              onDrop={(e) => handleSectionDrop(e, 'front')}
              className={`rounded-lg transition-colors ${sectionDragOver === 'front' ? 'bg-primary/5 ring-1 ring-primary/30' : ''}`}
            >
              {[
                ...(leftCorner ? [{ frame: leftCorner, draggable: true, section: 'front' as const }] : []),
                ...frontRegular.map(f => ({ frame: f, draggable: true, section: 'front' as const })),
                ...(rightCorner ? [{ frame: rightCorner, draggable: true, section: 'front' as const }] : []),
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
          </div>
        </div>
      )}
    </div>
  );
}

// ── Sub-components ─────────────────────────────────────────────────────────────

interface RegularFrameContentProps {
  availableWidths: Width[];
  regularWidth: Width;
  setRegularWidth: (w: Width) => void;
  globalHeight: Height;
  globalDepth: Depth;
  colorModifier: number;
  hasLeftCorner: boolean;
  hasRightCorner: boolean;
  effectiveTargetWall: 'front' | 'left-side' | 'right-side';
  setTargetWall: (w: 'front' | 'left-side' | 'right-side') => void;
  onAddFrame: () => void;
}

function RegularFrameContent({
  availableWidths,
  regularWidth,
  setRegularWidth,
  globalHeight,
  globalDepth,
  colorModifier,
  hasLeftCorner,
  hasRightCorner,
  effectiveTargetWall,
  setTargetWall,
  onAddFrame,
}: RegularFrameContentProps) {
  const wallLabel =
    effectiveTargetWall === 'left-side' ? 'left wall' :
    effectiveTargetWall === 'right-side' ? 'right wall' : '';

  if (availableWidths.length === 0) {
    const hint = (hasLeftCorner || hasRightCorner)
      ? "Remove a frame or switch to a side wall"
      : "Remove a frame to free up space";
    return (
      <div className="rounded-xl border border-dashed p-5 text-center space-y-1">
        <p className="text-sm font-medium text-muted-foreground">Front wall is full</p>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Width cards */}
      <div className={cn("grid gap-2", availableWidths.length === 3 ? "grid-cols-3" : availableWidths.length === 2 ? "grid-cols-2" : "grid-cols-1")}>
        {availableWidths.map(w => {
          const price = FRAME_PRICES[w][globalHeight][globalDepth] + colorModifier;
          return (
            <button
              key={w}
              onClick={() => setRegularWidth(w)}
              data-testid={`radio-regular-width-${w}`}
              className={cn(
                "flex flex-col items-center py-3 px-2 rounded-xl border-2 transition-all",
                regularWidth === w
                  ? "border-foreground bg-foreground/5 shadow-sm"
                  : "border-border hover:border-foreground/40"
              )}
            >
              <span className="text-lg font-bold leading-none">{w}</span>
              <span className="text-xs text-muted-foreground mt-0.5">cm</span>
              <span className="text-sm font-semibold mt-2" data-testid={w === regularWidth ? "text-regular-price" : undefined}>
                €{price}
              </span>
            </button>
          );
        })}
      </div>

      {/* Target wall selector — only shown when corner frames exist */}
      {(hasLeftCorner || hasRightCorner) && (
        <div className="space-y-2">
          <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Wall</span>
          <div className="flex gap-2 flex-wrap">
            {([
              { value: 'front' as const, label: 'Front', show: true },
              { value: 'left-side' as const, label: 'Left side', show: hasLeftCorner },
              { value: 'right-side' as const, label: 'Right side', show: hasRightCorner },
            ] as const).filter(w => w.show).map(w => (
              <button
                key={w.value}
                onClick={() => setTargetWall(w.value)}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-medium border transition-all",
                  effectiveTargetWall === w.value
                    ? "bg-foreground text-background border-foreground"
                    : "border-border text-muted-foreground hover:border-foreground/40 hover:text-foreground"
                )}
              >
                {w.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <Button
        onClick={onAddFrame}
        className="w-full"
        data-testid="button-add-regular-frame"
      >
        Add {regularWidth} cm{wallLabel ? ` ${wallLabel}` : ''} frame
      </Button>
    </div>
  );
}

interface CornerFrameContentProps {
  availableOrientations: ReadonlyArray<'left' | 'right'>;
  cornerOrientation: 'left' | 'right';
  setCornerOrientation: (o: 'left' | 'right') => void;
  globalDepth: Depth;
  cornerPrice: number;
  onAddFrame: () => void;
}

function CornerFrameContent({
  availableOrientations,
  cornerOrientation,
  setCornerOrientation,
  globalDepth,
  cornerPrice,
  onAddFrame,
}: CornerFrameContentProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2 p-3 bg-muted/40 rounded-xl">
        <Info className="h-3.5 w-3.5 mt-0.5 text-muted-foreground flex-shrink-0" />
        <p className="text-xs text-muted-foreground">
          Corner frames are {getCornerFrameWidth(globalDepth)} cm wide — 53 cm face + {globalDepth} cm depth arm
        </p>
      </div>

      {/* Orientation cards — grid-cols-1 when only one option available */}
      <div className={cn("grid gap-2", availableOrientations.length === 1 ? "grid-cols-1" : "grid-cols-2")}>
        {availableOrientations.map(o => (
          <button
            key={o}
            onClick={() => setCornerOrientation(o)}
            data-testid={`radio-orient-${o}`}
            className={cn(
              "flex flex-col items-center py-3 px-2 rounded-xl border-2 transition-all capitalize",
              cornerOrientation === o
                ? "border-foreground bg-foreground/5 shadow-sm"
                : "border-border hover:border-foreground/40"
            )}
          >
            <span className="text-sm font-semibold">{o}</span>
            <span className="text-xs text-muted-foreground mt-0.5">{getCornerFrameWidth(globalDepth)} cm</span>
            <span className="text-sm font-semibold mt-2" data-testid={cornerOrientation === o ? "text-corner-price" : undefined}>
              €{cornerPrice}
            </span>
          </button>
        ))}
      </div>

      <Button
        onClick={onAddFrame}
        className="w-full"
        data-testid="button-add-corner-frame"
      >
        Add {cornerOrientation} corner frame
      </Button>
    </div>
  );
}
