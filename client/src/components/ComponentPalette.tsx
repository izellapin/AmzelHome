import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { GripVertical } from "lucide-react";

const COMPONENTS = [
  { id: 'shelf', type: 'shelf' as const, name: 'Shelf', price: 15, icon: '📚' },
  { id: 'drawer', type: 'drawer' as const, name: 'Drawer', price: 45, icon: '🗄️' },
  { id: 'rail', type: 'hanging-rail' as const, name: 'Hanging Rail', price: 25, icon: '👔' },
  { id: 'shoe', type: 'shoe-rack' as const, name: 'Shoe Rack', price: 35, icon: '👞' },
];

interface ComponentPaletteProps {
  onStartDrag: (component: typeof COMPONENTS[0]) => void;
  selectedCorpId?: string;
}

export default function ComponentPalette({ onStartDrag, selectedCorpId }: ComponentPaletteProps) {
  const handleDragStart = (e: React.DragEvent, component: typeof COMPONENTS[0]) => {
    e.dataTransfer.effectAllowed = 'copy';
    e.dataTransfer.setData('component', JSON.stringify(component));
    onStartDrag(component);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Interior Components</CardTitle>
        {!selectedCorpId && (
          <p className="text-xs text-muted-foreground">Select a corp to add components</p>
        )}
      </CardHeader>
      <CardContent className="space-y-2">
        {COMPONENTS.map((comp) => (
          <div
            key={comp.id}
            draggable={!!selectedCorpId}
            onDragStart={(e) => handleDragStart(e, comp)}
            className={`flex items-center justify-between p-2 border rounded-md transition-all ${
              selectedCorpId 
                ? 'cursor-move hover-elevate active-elevate-2' 
                : 'opacity-50 cursor-not-allowed'
            }`}
            data-testid={`component-${comp.id}`}
          >
            <div className="flex items-center gap-2">
              {selectedCorpId && <GripVertical className="h-4 w-4 text-muted-foreground" />}
              <span className="text-lg">{comp.icon}</span>
              <span className="text-sm font-medium">{comp.name}</span>
            </div>
            <span className="text-sm text-muted-foreground">${comp.price}</span>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
