import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Trash2 } from "lucide-react";
import type { Door, Handle, HandleType } from "@shared/schema";
import { HANDLE_PRICES } from "@shared/pricing";

interface HandlesPanelProps {
  doors: Door[];
  handles: Handle[];
  onAddHandle: (handle: Omit<Handle, 'id'>) => void;
  onRemoveHandle: (handleId: string) => void;
}

export default function HandlesPanel({
  doors,
  handles,
  onAddHandle,
  onRemoveHandle,
}: HandlesPanelProps) {
  const [selectedDoorId, setSelectedDoorId] = useState<string>("");
  const [handleType, setHandleType] = useState<HandleType>('metal');
  const [color, setColor] = useState<'silver' | 'black' | 'brass' | 'leather'>('silver');

  const handlePrice = HANDLE_PRICES[handleType];

  const handleAddHandle = () => {
    if (!selectedDoorId) return;
    
    const handle: Omit<Handle, 'id'> = {
      doorId: selectedDoorId,
      type: handleType,
      color,
    };
    onAddHandle(handle);
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Add Handles</CardTitle>
          <p className="text-sm text-muted-foreground">
            Add handles to your doors
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Select Door</Label>
            <Select value={selectedDoorId} onValueChange={setSelectedDoorId}>
              <SelectTrigger data-testid="select-handle-door">
                <SelectValue placeholder="Choose a door" />
              </SelectTrigger>
              <SelectContent>
                {doors.map((door, idx) => (
                  <SelectItem key={door.id} value={door.id} data-testid={`select-door-option-${idx}`}>
                    {door.type} - {door.style} - {door.color}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {selectedDoorId && (
            <>
              <div className="space-y-2">
                <Label>Handle Type</Label>
                <RadioGroup value={handleType} onValueChange={(v) => setHandleType(v as HandleType)}>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="metal" id="handle-metal" data-testid="radio-handle-metal" />
                    <Label htmlFor="handle-metal">Metal ${HANDLE_PRICES.metal}</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="leather" id="handle-leather" data-testid="radio-handle-leather" />
                    <Label htmlFor="handle-leather">Leather ${HANDLE_PRICES.leather}</Label>
                  </div>
                  <div className="flex items-center space-x-2">
                    <RadioGroupItem value="integrated" id="handle-integrated" data-testid="radio-handle-integrated" />
                    <Label htmlFor="handle-integrated">Integrated (Free)</Label>
                  </div>
                </RadioGroup>
              </div>

              {handleType !== 'integrated' && (
                <div className="space-y-2">
                  <Label>Color</Label>
                  <RadioGroup value={color} onValueChange={(v) => setColor(v as any)}>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="silver" id="color-silver" data-testid="radio-handle-color-silver" />
                      <Label htmlFor="color-silver">Silver</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="black" id="color-black" data-testid="radio-handle-color-black" />
                      <Label htmlFor="color-black">Black</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="brass" id="color-brass" data-testid="radio-handle-color-brass" />
                      <Label htmlFor="color-brass">Brass</Label>
                    </div>
                    {handleType === 'leather' && (
                      <div className="flex items-center space-x-2">
                        <RadioGroupItem value="leather" id="color-leather" data-testid="radio-handle-color-leather" />
                        <Label htmlFor="color-leather">Brown Leather</Label>
                      </div>
                    )}
                  </RadioGroup>
                </div>
              )}

              <div className="flex justify-between items-center pt-4 border-t">
                <span className="font-semibold">Price:</span>
                <span className="text-lg font-bold" data-testid="text-handle-price">${handlePrice}</span>
              </div>

              <Button 
                onClick={handleAddHandle} 
                className="w-full"
                data-testid="button-add-handle"
              >
                Add Handle
              </Button>
            </>
          )}
        </CardContent>
      </Card>

      {handles.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Current Handles ({handles.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {handles.map((handle, idx) => (
              <div
                key={handle.id}
                className="flex items-center justify-between p-3 border rounded-lg hover-elevate"
                data-testid={`handle-item-${idx}`}
              >
                <div className="flex items-center gap-2">
                  <Badge variant="secondary">{handle.type}</Badge>
                  <span className="text-sm">{handle.color}</span>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => onRemoveHandle(handle.id)}
                  data-testid={`button-remove-handle-${idx}`}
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
