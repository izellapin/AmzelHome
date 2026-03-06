import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Trash2 } from "lucide-react";
import type { Frame, Door, RegularFrame, CornerFrame } from "@shared/schema";
import { getDoorPrice, getColorModifier } from "@shared/pricing";
import { useCatalog } from "@/lib/catalogContext";

interface DoorsPanelProps {
  frames: Frame[];
  doors: Door[];
  onAddDoors: (doors: Omit<Door, 'id'>[]) => void;
  onRemoveDoor: (doorId: string) => void;
}

export default function DoorsPanel({ frames, doors, onAddDoors, onRemoveDoor }: DoorsPanelProps) {
  const { colors: catalogColors } = useCatalog();
  const doorColors = catalogColors.filter(c => c.appliesTo.includes('doors'));

  const [selectedFrameId, setSelectedFrameId] = useState<string>("");
  const [hinge50, setHinge50] = useState<'left' | 'right'>('right');
  const [largeOn75, setLargeOn75] = useState<'left' | 'right'>('left');
  const [style, setStyle] = useState<'plain' | 'mirror' | 'glass' | 'frosted-glass' | 'wood-effect'>('plain');
  const [color, setColor] = useState<string>('white');

  const framesWithDoors = new Set(doors.map(d => d.frameId));
  const selectedFrame = frames.find(f => f.id === selectedFrameId);
  const alreadyHasDoors = framesWithDoors.has(selectedFrameId);

  const frameWidth = selectedFrame
    ? selectedFrame.type === 'corner' ? 100 : (selectedFrame as RegularFrame).width
    : 0;

  const buildDoorSpec = (): Omit<Door, 'id'>[] => {
    if (!selectedFrame) return [];
    const base = { frameId: selectedFrameId, type: 'hinged' as const, style, color };
    if (frameWidth === 50) {
      return [{ ...base, panelWidth: 50, hinge: hinge50 }];
    } else if (frameWidth === 75) {
      if (largeOn75 === 'left') {
        return [
          { ...base, panelWidth: 50, hinge: 'left' as const },
          { ...base, panelWidth: 25, hinge: 'right' as const },
        ];
      } else {
        return [
          { ...base, panelWidth: 25, hinge: 'left' as const },
          { ...base, panelWidth: 50, hinge: 'right' as const },
        ];
      }
    } else {
      // 100 cm or corner → 2 × 50 cm
      return [
        { ...base, panelWidth: 50, hinge: 'left' as const },
        { ...base, panelWidth: 50, hinge: 'right' as const },
      ];
    }
  };

  const doorSpec = buildDoorSpec();
  const colorMod = getColorModifier(color, catalogColors, 'doors');
  const totalPrice = doorSpec.reduce((sum, d) => sum + getDoorPrice({ ...d, id: '' }) + colorMod, 0);

  const getFrameLabel = (frame: Frame) => {
    if (frame.type === 'corner') {
      const ori = (frame as CornerFrame).orientation;
      return `Corner ${ori === 'left' ? 'Left' : 'Right'}`;
    }
    return `${(frame as RegularFrame).width} cm frame`;
  };

  const doorsByFrame = frames
    .map(f => ({ frame: f, frameDoors: doors.filter(d => d.frameId === f.id) }))
    .filter(({ frameDoors }) => frameDoors.length > 0);

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Add Doors</CardTitle>
          <p className="text-sm text-muted-foreground">Hinged doors — one set per frame</p>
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
                  {/* Door count summary */}
                  <div className="bg-muted/40 rounded-md p-3 space-y-3">
                    <p className="text-sm font-medium">
                      {frameWidth === 50 && '1 door · 50 cm'}
                      {frameWidth === 75 && '2 doors · 50 cm + 25 cm'}
                      {frameWidth >= 100 && '2 doors · 50 cm + 50 cm'}
                    </p>

                    {frameWidth === 50 && (
                      <div className="space-y-1.5">
                        <Label className="text-xs text-muted-foreground">Hinge side</Label>
                        <RadioGroup
                          value={hinge50}
                          onValueChange={(v) => setHinge50(v as 'left' | 'right')}
                          className="flex gap-6"
                        >
                          <div className="flex items-center space-x-2">
                            <RadioGroupItem value="left" id="hinge-left" />
                            <Label htmlFor="hinge-left">Left</Label>
                          </div>
                          <div className="flex items-center space-x-2">
                            <RadioGroupItem value="right" id="hinge-right" />
                            <Label htmlFor="hinge-right">Right</Label>
                          </div>
                        </RadioGroup>
                      </div>
                    )}

                    {frameWidth === 75 && (
                      <div className="space-y-1.5">
                        <Label className="text-xs text-muted-foreground">50 cm door on</Label>
                        <RadioGroup
                          value={largeOn75}
                          onValueChange={(v) => setLargeOn75(v as 'left' | 'right')}
                          className="flex gap-6"
                        >
                          <div className="flex items-center space-x-2">
                            <RadioGroupItem value="left" id="large-left" />
                            <Label htmlFor="large-left">Left</Label>
                          </div>
                          <div className="flex items-center space-x-2">
                            <RadioGroupItem value="right" id="large-right" />
                            <Label htmlFor="large-right">Right</Label>
                          </div>
                        </RadioGroup>
                      </div>
                    )}

                    {frameWidth >= 100 && (
                      <p className="text-xs text-muted-foreground">
                        Left door hinged left · Right door hinged right
                      </p>
                    )}
                  </div>

                  {/* Style */}
                  <div className="space-y-2">
                    <Label>Style</Label>
                    <RadioGroup
                      value={style}
                      onValueChange={(v) => setStyle(v as typeof style)}
                      className="grid grid-cols-2 gap-x-4 gap-y-2"
                    >
                      {(['plain', 'mirror', 'glass', 'frosted-glass', 'wood-effect'] as const).map(s => (
                        <div key={s} className="flex items-center space-x-2">
                          <RadioGroupItem value={s} id={`style-${s}`} data-testid={`radio-style-${s}`} />
                          <Label htmlFor={`style-${s}`} className="capitalize">
                            {s.replace('-', ' ')}
                          </Label>
                        </div>
                      ))}
                    </RadioGroup>
                  </div>

                  {/* Color */}
                  <div className="space-y-2">
                    <Label>Color</Label>
                    <RadioGroup
                      value={color}
                      onValueChange={setColor}
                      className="grid grid-cols-2 gap-x-4 gap-y-2"
                    >
                      {doorColors.map(c => (
                        <div key={c.id} className="flex items-center space-x-2">
                          <RadioGroupItem value={c.id} id={`door-color-${c.id}`} data-testid={`radio-door-color-${c.id}`} />
                          <Label htmlFor={`door-color-${c.id}`} className="flex items-center gap-1.5">
                            <span
                              className="inline-block w-3.5 h-3.5 rounded-full border border-border shrink-0"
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

                  <div className="flex justify-between items-center pt-4 border-t">
                    <span className="font-semibold">Price:</span>
                    <span className="text-lg font-bold" data-testid="text-door-price">${totalPrice}</span>
                  </div>

                  <Button
                    onClick={() => { onAddDoors(doorSpec); setSelectedFrameId(""); }}
                    className="w-full"
                    data-testid="button-add-door"
                  >
                    Add Doors
                  </Button>
                </>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {doorsByFrame.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Current Doors ({doors.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {doorsByFrame.map(({ frame, frameDoors }, idx) => (
              <div
                key={frame.id}
                className="flex items-center justify-between p-3 border rounded-lg"
                data-testid={`door-item-${idx}`}
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary">{frameDoors.length} hinged</Badge>
                    <span className="text-sm font-medium">{getFrameLabel(frame)}</span>
                  </div>
                  <p className="text-xs text-muted-foreground capitalize">
                    {frameDoors[0].style.replace('-', ' ')} · {frameDoors[0].color}
                    {frameDoors.length === 1 && frameDoors[0].hinge && ` · hinge ${frameDoors[0].hinge}`}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => frameDoors.forEach(d => onRemoveDoor(d.id))}
                  data-testid={`button-remove-door-${idx}`}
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
