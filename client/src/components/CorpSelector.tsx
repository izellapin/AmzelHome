import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Plus } from "lucide-react";
import { useState } from "react";
import type { CorpDimensions, CorpType } from "@shared/schema";

interface CorpSelectorProps {
  onAddCorp: (dimensions: CorpDimensions, price: number) => void;
}

const CORP_PRICES = {
  50: { 201: { 35: 199, 58: 229 }, 236: { 35: 229, 58: 259 } },
  75: { 201: { 35: 249, 58: 279 }, 236: { 35: 279, 58: 309 } },
  100: { 201: { 35: 299, 58: 329 }, 236: { 35: 329, 58: 359 } },
  corner: { 201: { 35: 349, 58: 379 }, 236: { 35: 379, 58: 409 } },
};

export default function CorpSelector({ onAddCorp }: CorpSelectorProps) {
  const [width, setWidth] = useState<50 | 75 | 100>(50);
  const [height, setHeight] = useState<201 | 236>(201);
  const [depth, setDepth] = useState<35 | 58>(58);
  const [type, setType] = useState<CorpType>("standard");

  const getPrice = () => {
    if (type === 'corner') {
      return CORP_PRICES.corner[height][depth];
    }
    return CORP_PRICES[width][height][depth];
  };

  const handleAddCorp = () => {
    const dimensions: CorpDimensions = {
      width: type === 'corner' ? 100 : width,
      height,
      depth,
      type,
    };
    onAddCorp(dimensions, getPrice());
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Add Corp</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label>Type</Label>
          <Select value={type} onValueChange={(v) => setType(v as CorpType)}>
            <SelectTrigger data-testid="select-corp-type">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="standard">Standard</SelectItem>
              <SelectItem value="corner">Corner</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {type === 'standard' && (
          <div className="space-y-2">
            <Label>Width (cm)</Label>
            <Select value={width.toString()} onValueChange={(v) => setWidth(Number(v) as 50 | 75 | 100)}>
              <SelectTrigger data-testid="select-width">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="50">50 cm</SelectItem>
                <SelectItem value="75">75 cm</SelectItem>
                <SelectItem value="100">100 cm</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}

        <div className="space-y-2">
          <Label>Height (cm)</Label>
          <Select value={height.toString()} onValueChange={(v) => setHeight(Number(v) as 201 | 236)}>
            <SelectTrigger data-testid="select-height">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="201">201 cm</SelectItem>
              <SelectItem value="236">236 cm</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <Label>Depth (cm)</Label>
          <Select value={depth.toString()} onValueChange={(v) => setDepth(Number(v) as 35 | 58)}>
            <SelectTrigger data-testid="select-depth">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="35">35 cm</SelectItem>
              <SelectItem value="58">58 cm</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center justify-between pt-2 border-t">
          <span className="font-semibold">Price:</span>
          <span className="text-lg font-bold" data-testid="text-corp-price">${getPrice()}</span>
        </div>

        <Button 
          className="w-full" 
          onClick={handleAddCorp}
          data-testid="button-add-corp"
        >
          <Plus className="h-4 w-4 mr-2" />
          Add Corp
        </Button>
      </CardContent>
    </Card>
  );
}
