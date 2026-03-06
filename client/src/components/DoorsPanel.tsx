import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Checkbox } from "@/components/ui/checkbox";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Trash2 } from "lucide-react";
import type { Frame, Door, RegularFrame, CornerFrame } from "@shared/schema";
import { getDoorPrice, getColorModifier, getSlidingDoorPrice } from "@shared/pricing";
import { canAddSlidingDoor } from "@shared/buildState";
import { getFrameWidth } from "@shared/buildState";
import { useCatalog } from "@/lib/catalogContext";

interface DoorsPanelProps {
  frames: Frame[];
  doors: Door[];
  onAddDoors: (doors: Omit<Door, 'id'>[]) => void;
  onRemoveDoor: (doorId: string) => void;
}

const DOOR_STYLES = ['plain', 'mirror', 'glass', 'frosted-glass', 'wood-effect'] as const;
type DoorStyle = typeof DOOR_STYLES[number];

function getFrameLabel(frame: Frame) {
  if (frame.type === 'corner') {
    return `Corner ${(frame as CornerFrame).orientation === 'left' ? 'Left' : 'Right'}`;
  }
  return `${(frame as RegularFrame).width} cm frame`;
}

export default function DoorsPanel({ frames, doors, onAddDoors, onRemoveDoor }: DoorsPanelProps) {
  const { colors: catalogColors } = useCatalog();
  const doorColors = catalogColors.filter(c => c.appliesTo.includes('doors'));

  // ─── Hinged door state ─────────────────────────────────────────────────────
  const [selectedFrameId, setSelectedFrameId] = useState<string>("");
  const [hinge50, setHinge50] = useState<'left' | 'right'>('right');
  const [largeOn75, setLargeOn75] = useState<'left' | 'right'>('left');
  const [hingedStyle, setHingedStyle] = useState<DoorStyle>('plain');
  const [hingedColor, setHingedColor] = useState<string>('white');

  // ─── Sliding door state ────────────────────────────────────────────────────
  const [selectedSpanIds, setSelectedSpanIds] = useState<string[]>([]);
  const [slidingStyle, setSlidingStyle] = useState<DoorStyle>('plain');
  const [slidingColor, setSlidingColor] = useState<string>('white');

  // Frames that can receive doors
  const framesWithDoors = new Set(doors.flatMap(d => d.spanFrameIds ?? [d.frameId]));
  const selectedFrame = frames.find(f => f.id === selectedFrameId);
  const alreadyHasDoors = framesWithDoors.has(selectedFrameId);

  const frameWidth = selectedFrame
    ? selectedFrame.type === 'corner' ? 100 : (selectedFrame as RegularFrame).width
    : 0;

  const buildHingedSpec = (): Omit<Door, 'id'>[] => {
    if (!selectedFrame) return [];
    const base = { frameId: selectedFrameId, type: 'hinged' as const, style: hingedStyle, color: hingedColor };
    if (frameWidth === 50) return [{ ...base, panelWidth: 50, hinge: hinge50 }];
    if (frameWidth === 75) {
      if (largeOn75 === 'left') return [{ ...base, panelWidth: 50, hinge: 'left' as const }, { ...base, panelWidth: 25, hinge: 'right' as const }];
      return [{ ...base, panelWidth: 25, hinge: 'left' as const }, { ...base, panelWidth: 50, hinge: 'right' as const }];
    }
    return [{ ...base, panelWidth: 50, hinge: 'left' as const }, { ...base, panelWidth: 50, hinge: 'right' as const }];
  };

  const hingedSpec = buildHingedSpec();
  const hingedColorMod = getColorModifier(hingedColor, catalogColors, 'doors');
  const hingedTotalPrice = hingedSpec.reduce((s, d) => s + getDoorPrice({ ...d, id: '' }) + hingedColorMod, 0);

  // ─── Sliding door validation ───────────────────────────────────────────────
  // Only front-wall regular frames (no corner, no side-wall)
  const eligibleFrames = frames.filter(f => f.type === 'regular' && f.wall !== 'left-side' && f.wall !== 'right-side')
    .sort((a, b) => a.x - b.x);

  const buildState = { frames, doors, handles: [], interiors: [], step: 'doors' as const, totalWidthCm: 0, globalHeight: 236 as const, globalDepth: 58 as const };
  const slidingValidation = canAddSlidingDoor(buildState, selectedSpanIds);
  const spanTotalWidth = selectedSpanIds
    .map(id => frames.find(f => f.id === id))
    .filter((f): f is Frame => f != null)
    .reduce((s, f) => s + getFrameWidth(f), 0);
  const slidingColorMod = getColorModifier(slidingColor, catalogColors, 'doors');
  const slidingPrice = selectedSpanIds.length > 0 && slidingValidation.ok
    ? getSlidingDoorPrice(spanTotalWidth, slidingStyle) + slidingColorMod
    : 0;

  const toggleSpanId = (frameId: string) => {
    setSelectedSpanIds(prev =>
      prev.includes(frameId) ? prev.filter(id => id !== frameId) : [...prev, frameId]
    );
  };

  const handleAddSlidingDoors = () => {
    if (!slidingValidation.ok || selectedSpanIds.length === 0) return;
    const sortedSpanIds = [...selectedSpanIds].sort((a, b) => {
      const fa = frames.find(f => f.id === a);
      const fb = frames.find(f => f.id === b);
      return (fa?.x ?? 0) - (fb?.x ?? 0);
    });
    onAddDoors([{
      frameId: sortedSpanIds[0],
      type: 'sliding',
      style: slidingStyle,
      color: slidingColor,
      spanFrameIds: sortedSpanIds,
    }]);
    setSelectedSpanIds([]);
  };

  // ─── Current doors list ────────────────────────────────────────────────────
  const doorsByFrame = frames
    .map(f => ({ frame: f, frameDoors: doors.filter(d => d.frameId === f.id) }))
    .filter(({ frameDoors }) => frameDoors.length > 0);

  const slidingDoors = doors.filter(d => d.type === 'sliding');

  return (
    <div className="space-y-4">
      <Tabs defaultValue="hinged">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="hinged">Hinged Doors</TabsTrigger>
          <TabsTrigger value="sliding">Sliding Doors</TabsTrigger>
        </TabsList>

        {/* ── Hinged tab ── */}
        <TabsContent value="hinged" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Add Hinged Doors</CardTitle>
              <p className="text-sm text-muted-foreground">One set per frame</p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Select Frame</Label>
                <Select value={selectedFrameId} onValueChange={setSelectedFrameId}>
                  <SelectTrigger data-testid="select-door-frame">
                    <SelectValue placeholder="Choose a frame" />
                  </SelectTrigger>
                  <SelectContent>
                    {frames.map((frame, idx) => (
                      <SelectItem key={frame.id} value={frame.id} data-testid={`select-frame-option-${idx}`}>
                        {getFrameLabel(frame)}{framesWithDoors.has(frame.id) ? ' ✓' : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {selectedFrame && (
                <>
                  {alreadyHasDoors ? (
                    <p className="text-sm text-amber-600 dark:text-amber-400">
                      This frame already has doors. Remove them below to reconfigure.
                    </p>
                  ) : (
                    <>
                      <div className="bg-muted/40 rounded-md p-3 space-y-3">
                        <p className="text-sm font-medium">
                          {frameWidth === 50 && '1 door · 50 cm'}
                          {frameWidth === 75 && '2 doors · 50 cm + 25 cm'}
                          {frameWidth >= 100 && '2 doors · 50 cm + 50 cm'}
                        </p>
                        {frameWidth === 50 && (
                          <div className="space-y-1.5">
                            <Label className="text-xs text-muted-foreground">Hinge side</Label>
                            <RadioGroup value={hinge50} onValueChange={(v) => setHinge50(v as 'left' | 'right')} className="flex gap-6">
                              <div className="flex items-center space-x-2"><RadioGroupItem value="left" id="hinge-left" /><Label htmlFor="hinge-left">Left</Label></div>
                              <div className="flex items-center space-x-2"><RadioGroupItem value="right" id="hinge-right" /><Label htmlFor="hinge-right">Right</Label></div>
                            </RadioGroup>
                          </div>
                        )}
                        {frameWidth === 75 && (
                          <div className="space-y-1.5">
                            <Label className="text-xs text-muted-foreground">50 cm door on</Label>
                            <RadioGroup value={largeOn75} onValueChange={(v) => setLargeOn75(v as 'left' | 'right')} className="flex gap-6">
                              <div className="flex items-center space-x-2"><RadioGroupItem value="left" id="large-left" /><Label htmlFor="large-left">Left</Label></div>
                              <div className="flex items-center space-x-2"><RadioGroupItem value="right" id="large-right" /><Label htmlFor="large-right">Right</Label></div>
                            </RadioGroup>
                          </div>
                        )}
                        {frameWidth >= 100 && (
                          <p className="text-xs text-muted-foreground">Left door hinged left · Right door hinged right</p>
                        )}
                      </div>

                      <div className="space-y-2">
                        <Label>Style</Label>
                        <RadioGroup value={hingedStyle} onValueChange={(v) => setHingedStyle(v as DoorStyle)} className="grid grid-cols-2 gap-x-4 gap-y-2">
                          {DOOR_STYLES.map(s => (
                            <div key={s} className="flex items-center space-x-2">
                              <RadioGroupItem value={s} id={`style-${s}`} data-testid={`radio-style-${s}`} />
                              <Label htmlFor={`style-${s}`} className="capitalize">{s.replace('-', ' ')}</Label>
                            </div>
                          ))}
                        </RadioGroup>
                      </div>

                      <div className="space-y-2">
                        <Label>Color</Label>
                        <RadioGroup value={hingedColor} onValueChange={setHingedColor} className="grid grid-cols-2 gap-x-4 gap-y-2">
                          {doorColors.map(c => (
                            <div key={c.id} className="flex items-center space-x-2">
                              <RadioGroupItem value={c.id} id={`door-color-${c.id}`} data-testid={`radio-door-color-${c.id}`} />
                              <Label htmlFor={`door-color-${c.id}`} className="flex items-center gap-1.5">
                                <span className="inline-block w-3.5 h-3.5 rounded-full border border-border shrink-0" style={{ background: c.hex }} />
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

                      <div className="flex justify-between items-center pt-4 border-t">
                        <span className="font-semibold">Price:</span>
                        <span className="text-lg font-bold" data-testid="text-door-price">€{hingedTotalPrice.toFixed(2)}</span>
                      </div>

                      <Button onClick={() => { onAddDoors(hingedSpec); setSelectedFrameId(""); }} className="w-full" data-testid="button-add-door">
                        Add Doors
                      </Button>
                    </>
                  )}
                </>
              )}
            </CardContent>
          </Card>

          {doorsByFrame.filter(({ frameDoors }) => frameDoors.some(d => d.type === 'hinged')).length > 0 && (
            <Card>
              <CardHeader><CardTitle>Current Hinged Doors</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {doorsByFrame.map(({ frame, frameDoors }, idx) => {
                  const hingedDoors = frameDoors.filter(d => d.type === 'hinged');
                  if (hingedDoors.length === 0) return null;
                  return (
                    <div key={frame.id} className="flex items-center justify-between p-3 border rounded-lg" data-testid={`door-item-${idx}`}>
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <Badge variant="secondary">{hingedDoors.length} hinged</Badge>
                          <span className="text-sm font-medium">{getFrameLabel(frame)}</span>
                        </div>
                        <p className="text-xs text-muted-foreground capitalize">
                          {hingedDoors[0].style.replace('-', ' ')} · {hingedDoors[0].color}
                          {hingedDoors.length === 1 && hingedDoors[0].hinge && ` · hinge ${hingedDoors[0].hinge}`}
                        </p>
                      </div>
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => hingedDoors.forEach(d => onRemoveDoor(d.id))} data-testid={`button-remove-door-${idx}`}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* ── Sliding tab ── */}
        <TabsContent value="sliding" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Add Sliding Door Pair</CardTitle>
              <p className="text-sm text-muted-foreground">
                Select consecutive front-wall frames to span. Supported widths: 100, 150, 200, 250, 300 cm.
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              {eligibleFrames.length === 0 ? (
                <p className="text-sm text-muted-foreground">Add regular front-wall frames first.</p>
              ) : (
                <>
                  <div className="space-y-2">
                    <Label>Select frames to span</Label>
                    <div className="space-y-2">
                      {eligibleFrames.map(frame => {
                        const hasDoor = framesWithDoors.has(frame.id);
                        const checked = selectedSpanIds.includes(frame.id);
                        return (
                          <div key={frame.id} className="flex items-center gap-3">
                            <Checkbox
                              id={`span-${frame.id}`}
                              checked={checked}
                              onCheckedChange={() => toggleSpanId(frame.id)}
                              disabled={hasDoor && !checked}
                              data-testid={`checkbox-span-${frame.id}`}
                            />
                            <Label htmlFor={`span-${frame.id}`} className={`flex items-center gap-2 ${hasDoor && !checked ? 'text-muted-foreground' : ''}`}>
                              <span>{(frame as RegularFrame).width} cm</span>
                              {hasDoor && !checked && <span className="text-xs">(has door)</span>}
                            </Label>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {selectedSpanIds.length > 0 && (
                    <div className="bg-muted/40 rounded-md p-3 text-sm">
                      <span className="font-medium">{selectedSpanIds.length} frame{selectedSpanIds.length > 1 ? 's' : ''}</span>
                      <span className="text-muted-foreground"> · {spanTotalWidth} cm total span</span>
                    </div>
                  )}

                  {selectedSpanIds.length > 0 && !slidingValidation.ok && (
                    <Alert variant="destructive">
                      <AlertDescription className="text-sm">{slidingValidation.reason}</AlertDescription>
                    </Alert>
                  )}

                  <div className="space-y-2">
                    <Label>Style</Label>
                    <RadioGroup value={slidingStyle} onValueChange={(v) => setSlidingStyle(v as DoorStyle)} className="grid grid-cols-2 gap-x-4 gap-y-2">
                      {DOOR_STYLES.map(s => (
                        <div key={s} className="flex items-center space-x-2">
                          <RadioGroupItem value={s} id={`sliding-style-${s}`} />
                          <Label htmlFor={`sliding-style-${s}`} className="capitalize">{s.replace('-', ' ')}</Label>
                        </div>
                      ))}
                    </RadioGroup>
                  </div>

                  <div className="space-y-2">
                    <Label>Color</Label>
                    <RadioGroup value={slidingColor} onValueChange={setSlidingColor} className="grid grid-cols-2 gap-x-4 gap-y-2">
                      {doorColors.map(c => (
                        <div key={c.id} className="flex items-center space-x-2">
                          <RadioGroupItem value={c.id} id={`sliding-color-${c.id}`} />
                          <Label htmlFor={`sliding-color-${c.id}`} className="flex items-center gap-1.5">
                            <span className="inline-block w-3.5 h-3.5 rounded-full border border-border shrink-0" style={{ background: c.hex }} />
                            {c.name}
                          </Label>
                        </div>
                      ))}
                    </RadioGroup>
                  </div>

                  {slidingValidation.ok && selectedSpanIds.length > 0 && (
                    <div className="flex justify-between items-center pt-4 border-t">
                      <span className="font-semibold">Price:</span>
                      <span className="text-lg font-bold">€{slidingPrice.toFixed(2)}</span>
                    </div>
                  )}

                  <Button
                    onClick={handleAddSlidingDoors}
                    className="w-full"
                    disabled={!slidingValidation.ok || selectedSpanIds.length === 0}
                    data-testid="button-add-sliding-doors"
                  >
                    Add Sliding Doors
                  </Button>
                </>
              )}
            </CardContent>
          </Card>

          {slidingDoors.length > 0 && (
            <Card>
              <CardHeader><CardTitle>Current Sliding Doors</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {slidingDoors.map((door, idx) => {
                  const spanWidth = (door.spanFrameIds ?? [door.frameId])
                    .map(id => frames.find(f => f.id === id))
                    .filter((f): f is Frame => f != null)
                    .reduce((s, f) => s + getFrameWidth(f), 0);
                  return (
                    <div key={door.id} className="flex items-center justify-between p-3 border rounded-lg">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <Badge variant="secondary">Sliding pair</Badge>
                          <span className="text-sm font-medium">{spanWidth} cm span</span>
                        </div>
                        <p className="text-xs text-muted-foreground capitalize">
                          {door.style.replace('-', ' ')} · {door.color} · Push-to-open
                        </p>
                      </div>
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => onRemoveDoor(door.id)} data-testid={`button-remove-sliding-door-${idx}`}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
