import { useMemo } from "react";
import { GripVertical, Trash2, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { Corp, ComponentItem } from "@shared/schema";

interface CorpArrangementProps {
  corps: Corp[];
  components: ComponentItem[];
  onReorderCorp: (corpId: string, direction: 'left' | 'right') => void;
  onRemoveCorp: (corpId: string) => void;
  selectedCorpId?: string;
  onSelectCorp: (corpId: string) => void;
  onDropComponent?: (corpId: string, slot: number) => void;
}

export default function CorpArrangement({
  corps,
  components,
  onReorderCorp,
  onRemoveCorp,
  selectedCorpId,
  onSelectCorp,
  onDropComponent,
}: CorpArrangementProps) {
  const sortedCorps = useMemo(() => {
    return [...corps].sort((a, b) => a.order - b.order);
  }, [corps]);

  const getCorpComponents = (corpId: string) => {
    return components.filter(c => c.position?.corpId === corpId);
  };

  const handleDragOver = (e: React.DragEvent, corpId: string, slot: number) => {
    e.preventDefault();
    e.currentTarget.classList.add('bg-primary/10');
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.currentTarget.classList.remove('bg-primary/10');
  };

  const handleDrop = (e: React.DragEvent, corpId: string, slot: number) => {
    e.preventDefault();
    e.currentTarget.classList.remove('bg-primary/10');
    onDropComponent?.(corpId, slot);
  };

  return (
    <div className="flex gap-4 items-start overflow-x-auto pb-4">
      {sortedCorps.map((corp, idx) => {
        const corpComponents = getCorpComponents(corp.id);
        const maxSlots = corp.dimensions.height === 236 ? 8 : 7;
        const isSelected = selectedCorpId === corp.id;
        
        return (
          <div
            key={corp.id}
            className={`flex-shrink-0 border-2 rounded-lg p-3 transition-all ${
              isSelected ? 'border-primary bg-primary/5' : 'border-border'
            }`}
            onClick={() => onSelectCorp(corp.id)}
            data-testid={`corp-${idx}`}
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1">
                {idx > 0 && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6"
                    onClick={(e) => {
                      e.stopPropagation();
                      onReorderCorp(corp.id, 'left');
                    }}
                    data-testid={`button-move-left-${idx}`}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                )}
                <GripVertical className="h-4 w-4 text-muted-foreground" />
                {idx < sortedCorps.length - 1 && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6"
                    onClick={(e) => {
                      e.stopPropagation();
                      onReorderCorp(corp.id, 'right');
                    }}
                    data-testid={`button-move-right-${idx}`}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                )}
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-6 w-6"
                onClick={(e) => {
                  e.stopPropagation();
                  onRemoveCorp(corp.id);
                }}
                data-testid={`button-remove-corp-${idx}`}
              >
                <Trash2 className="h-3 w-3" />
              </Button>
            </div>

            <div className="text-center mb-2">
              <Badge variant="secondary" className="text-xs">
                {corp.dimensions.type === 'corner' ? 'Corner' : `${corp.dimensions.width}cm`}
              </Badge>
              <div className="text-xs text-muted-foreground mt-1">
                H:{corp.dimensions.height} D:{corp.dimensions.depth}
              </div>
            </div>

            <div 
              className="space-y-1"
              style={{ width: `${corp.dimensions.width * 0.8}px`, minWidth: '60px' }}
            >
              {Array.from({ length: maxSlots }).map((_, slotIdx) => {
                const component = corpComponents.find(c => c.position?.slot === slotIdx);
                return (
                  <div
                    key={slotIdx}
                    className="h-8 border border-dashed border-muted-foreground/30 rounded flex items-center justify-center text-xs transition-colors"
                    onDragOver={(e) => handleDragOver(e, corp.id, slotIdx)}
                    onDragLeave={handleDragLeave}
                    onDrop={(e) => handleDrop(e, corp.id, slotIdx)}
                    data-testid={`slot-${corp.id}-${slotIdx}`}
                  >
                    {component ? (
                      <span className="truncate px-1 text-primary font-medium">
                        {component.name}
                      </span>
                    ) : (
                      <span className="text-muted-foreground/50">—</span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
      
      {sortedCorps.length === 0 && (
        <div className="flex-1 min-h-[300px] border-2 border-dashed border-muted-foreground/30 rounded-lg flex items-center justify-center text-muted-foreground">
          <p>Add corps to start building your wardrobe</p>
        </div>
      )}
    </div>
  );
}
