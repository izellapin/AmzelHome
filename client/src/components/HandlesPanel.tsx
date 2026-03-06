import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Trash2 } from "lucide-react";
import type { Door, Handle } from "@shared/schema";
import { useCatalog } from "@/lib/catalogContext";

interface HandlesPanelProps {
  doors: Door[];
  handles: Handle[];
  onAddHandle: (handle: Omit<Handle, 'id'>) => void;
  onRemoveHandle: (handleId: string) => void;
}

const NAMED_SWATCH: Record<string, string> = {
  silver: 'bg-gray-300',
  black: 'bg-gray-900',
  brass: 'bg-yellow-600',
  white: 'bg-white border border-gray-300',
};

function colorSwatch(c: string): string {
  return NAMED_SWATCH[c] ?? 'bg-gray-400';
}

export default function HandlesPanel({
  doors,
  handles: doorHandles,
  onAddHandle,
  onRemoveHandle,
}: HandlesPanelProps) {
  const { handles } = useCatalog();

  const [selectedDoorId, setSelectedDoorId] = useState<string>("");
  const [handleType, setHandleType] = useState<string>(handles[0]?.id ?? 'none');
  const [color, setColor] = useState<string>('silver');

  // Sync handleType when catalog loads after mount (handles may be empty on first render)
  useEffect(() => {
    if (handles.length > 0 && (handleType === 'none' || !handles.find(h => h.id === handleType))) {
      setHandleType(handles[0].id);
    }
  }, [handles]); // eslint-disable-line react-hooks/exhaustive-deps

  const catalogEntry = handles.find(h => h.id === handleType) ?? handles[0];
  const availableColors = catalogEntry?.availableColors ?? [];
  const safeColor = availableColors.includes(color) ? color : (availableColors[0] ?? '');

  const handleAddHandle = () => {
    if (!selectedDoorId) return;
    onAddHandle({
      doorId: selectedDoorId,
      type: handleType,
      color: safeColor,
    });
  };

  const handleSelectType = (type: string) => {
    setHandleType(type);
    const entry = handles.find(h => h.id === type);
    if (entry && !entry.availableColors.includes(color) && entry.availableColors.length > 0) {
      setColor(entry.availableColors[0]);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Add Handles</CardTitle>
          <p className="text-sm text-muted-foreground">Add handles to your doors</p>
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
                <div className="grid grid-cols-1 gap-2">
                  {handles.map((entry) => (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => handleSelectType(entry.id)}
                      data-testid={`handle-card-${entry.id}`}
                      className={`text-left p-3 border rounded-lg transition-all hover-elevate ${
                        handleType === entry.id
                          ? 'border-primary bg-primary/5 ring-1 ring-primary'
                          : 'border-border'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2.5">
                          {entry.imageUrl && (
                            <img src={entry.imageUrl} alt={entry.name} className="h-8 w-8 rounded object-cover border border-border shrink-0" />
                          )}
                          <div>
                            <span className="font-medium text-sm">{entry.name}</span>
                            <p className="text-xs text-muted-foreground mt-0.5">{entry.description}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          {entry.lengthMm && (
                            <Badge variant="outline" className="text-xs">{entry.lengthMm}mm</Badge>
                          )}
                          <span className="text-sm font-semibold">
                            {entry.price === 0 ? 'Free' : `€${entry.price}`}
                          </span>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {availableColors.length > 0 && (
                <div className="space-y-2">
                  <Label>Color</Label>
                  <div className="flex gap-3 flex-wrap">
                    {availableColors.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setColor(c)}
                        data-testid={`handle-color-swatch-${c}`}
                        title={c.charAt(0).toUpperCase() + c.slice(1)}
                        className={`w-8 h-8 rounded-full transition-all ${colorSwatch(c)} ${
                          safeColor === c
                            ? 'ring-2 ring-offset-2 ring-primary'
                            : 'hover:ring-2 hover:ring-offset-1 hover:ring-muted-foreground'
                        }`}
                      />
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground capitalize">{safeColor}</p>
                </div>
              )}

              <div className="flex justify-between items-center pt-4 border-t">
                <span className="font-semibold">Price:</span>
                <span className="text-lg font-bold" data-testid="text-handle-price">
                  {catalogEntry?.price === 0 ? 'Free' : `€${catalogEntry?.price ?? 0}`}
                </span>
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

      {doorHandles.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Current Handles ({doorHandles.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {doorHandles.map((handle, idx) => (
              <div
                key={handle.id}
                className="flex items-center justify-between p-3 border rounded-lg hover-elevate"
                data-testid={`handle-item-${idx}`}
              >
                <div className="flex items-center gap-2">
                  <Badge variant="secondary">{handles.find(h => h.id === handle.type)?.name ?? handle.type}</Badge>
                  {handle.color && (
                    <div className={`w-4 h-4 rounded-full ${colorSwatch(handle.color)}`} />
                  )}
                  <span className="text-sm capitalize">{handle.color}</span>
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
