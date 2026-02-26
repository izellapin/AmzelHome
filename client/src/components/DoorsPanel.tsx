import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Trash2 } from "lucide-react";
import type { Frame, Door, DoorType, Width } from "@shared/schema";
import { getDoorPrice } from "@shared/pricing";

interface DoorsPanelProps {
  frames: Frame[];
  doors: Door[];
  selectedDoorId?: string;
  onAddDoor: (door: Omit<Door, 'id'>) => void;
  onRemoveDoor: (doorId: string) => void;
  onSelectDoor: (doorId: string) => void;
}

export default function DoorsPanel({
  frames,
  doors,
  selectedDoorId,
  onAddDoor,
  onRemoveDoor,
  onSelectDoor,
}: DoorsPanelProps) {
  const [selectedFrameId, setSelectedFrameId] = useState<string>("");
  const [doorType, setDoorType] = useState<DoorType>('hinged');
  const [style, setStyle] = useState<'plain' | 'mirror' | 'glass' | 'frosted-glass' | 'wood-effect'>('plain');
  const [color, setColor] = useState<'white' | 'beige' | 'gray' | 'black' | 'dark-gray'>('white');
  const [panelWidth, setPanelWidth] = useState<Width>(100);

  const eligibleFrames = frames.filter(f => f.type === 'regular');
  const selectedFrame = eligibleFrames.find(f => f.id === selectedFrameId);
  
  const doorPrice = selectedFrame ? getDoorPrice({
    id: '',
    frameId: selectedFrameId,
    type: doorType,
    style,
    color,
    panelWidth: doorType === 'hinged' ? panelWidth : undefined,
  }) : 0;

  const handleAddDoor = () => {
    if (!selectedFrameId) return;
    
    const door: Omit<Door, 'id'> = {
      frameId: selectedFrameId,
      type: doorType,
      style,
      color,
      panelWidth: doorType === 'hinged' ? panelWidth : undefined,
    };
    onAddDoor(door);
  };

  const getFrameLabel = (frame: Frame) => {
    if (frame.type === 'corner') return 'Corner';
    return `${frame.width}cm (H:${frame.height} D:${frame.depth})`;
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Add Doors</CardTitle>
          <p className="text-sm text-muted-foreground">
            Add doors to your frames (corner frames cannot have doors)
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Select Frame</Label>
            <Select value={selectedFrameId} onValueChange={setSelectedFrameId}>
              <SelectTrigger data-testid="select-door-frame">
                <SelectValue placeholder="Choose a frame" />
              </SelectTrigger>
              <SelectContent>
                {eligibleFrames.map((frame, idx) => (
                  <SelectItem key={frame.id} value={frame.id} data-testid={`select-frame-option-${idx}`}>
                    {getFrameLabel(frame)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {selectedFrameId && (
            <>
              <div className="space-y-2">
                <Label>Door Type</Label>
                <RadioGroup value={doorType} onValueChange={(v) => setDoorType(v as DoorType)}>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="hinged" id="door-hinged" data-testid="radio-door-hinged" />
                    <Label htmlFor="door-hinged">Hinged</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="sliding" id="door-sliding" data-testid="radio-door-sliding" />
                    <Label htmlFor="door-sliding">Sliding</Label>
                  </div>
                </RadioGroup>
              </div>

              {doorType === 'hinged' && (
                <div className="space-y-2">
                  <Label>Panel Width</Label>
                  <RadioGroup value={panelWidth.toString()} onValueChange={(v) => setPanelWidth(Number(v) as Width)}>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="50" id="panel-50" data-testid="radio-panel-50" />
                      <Label htmlFor="panel-50">50 cm</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="75" id="panel-75" data-testid="radio-panel-75" />
                      <Label htmlFor="panel-75">75 cm</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="100" id="panel-100" data-testid="radio-panel-100" />
                      <Label htmlFor="panel-100">100 cm</Label>
                    </div>
                  </RadioGroup>
                </div>
              )}

              <div className="space-y-2">
                <Label>Style</Label>
                <RadioGroup value={style} onValueChange={(v) => setStyle(v as 'plain' | 'mirror' | 'glass' | 'frosted-glass' | 'wood-effect')}>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="plain" id="style-plain" data-testid="radio-style-plain" />
                    <Label htmlFor="style-plain">Plain</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="mirror" id="style-mirror" data-testid="radio-style-mirror" />
                    <Label htmlFor="style-mirror">Mirror</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="glass" id="style-glass" data-testid="radio-style-glass" />
                    <Label htmlFor="style-glass">Glass</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="frosted-glass" id="style-frosted-glass" data-testid="radio-style-frosted-glass" />
                    <Label htmlFor="style-frosted-glass">Frosted Glass</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="wood-effect" id="style-wood-effect" data-testid="radio-style-wood-effect" />
                    <Label htmlFor="style-wood-effect">Wood Effect</Label>
                  </div>
                </RadioGroup>
              </div>

              <div className="space-y-2">
                <Label>Color</Label>
                <RadioGroup value={color} onValueChange={(v) => setColor(v as 'white' | 'beige' | 'gray' | 'black' | 'dark-gray')}>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="white" id="door-color-white" data-testid="radio-door-color-white" />
                    <Label htmlFor="door-color-white">White</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="beige" id="door-color-beige" data-testid="radio-door-color-beige" />
                    <Label htmlFor="door-color-beige">Beige</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="gray" id="door-color-gray" data-testid="radio-door-color-gray" />
                    <Label htmlFor="door-color-gray">Gray</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="black" id="door-color-black" data-testid="radio-door-color-black" />
                    <Label htmlFor="door-color-black">Black</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="dark-gray" id="door-color-dark-gray" data-testid="radio-door-color-dark-gray" />
                    <Label htmlFor="door-color-dark-gray">Dark Gray</Label>
                  </div>
                </RadioGroup>
              </div>

              <div className="flex justify-between items-center pt-4 border-t">
                <span className="font-semibold">Price:</span>
                <span className="text-lg font-bold" data-testid="text-door-price">${doorPrice}</span>
              </div>

              <Button 
                onClick={handleAddDoor} 
                className="w-full"
                data-testid="button-add-door"
              >
                Add Door
              </Button>
            </>
          )}
        </CardContent>
      </Card>

      {doors.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Current Doors ({doors.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {doors.map((door, idx) => {
              const frame = frames.find(f => f.id === door.frameId);
              return (
                <div
                  key={door.id}
                  className={`flex items-center justify-between p-3 border rounded-lg cursor-pointer hover-elevate ${
                    selectedDoorId === door.id ? 'border-primary bg-primary/5' : ''
                  }`}
                  onClick={() => onSelectDoor(door.id)}
                  data-testid={`door-item-${idx}`}
                >
                  <div className="flex items-center gap-2">
                    <Badge variant="secondary">{door.type}</Badge>
                    <span className="text-sm">
                      {door.style} - {door.color} - {frame && getFrameLabel(frame)}
                    </span>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemoveDoor(door.id);
                    }}
                    data-testid={`button-remove-door-${idx}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              );
            })}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
