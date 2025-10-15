import { useMemo, useState } from "react";
import { GripVertical, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { Corp, ComponentItem } from "@shared/schema";

interface CorpArrangementProps {
  corps: Corp[];
  components: ComponentItem[];
  onReorderCorps: (reorderedCorps: Corp[]) => void;
  onRemoveCorp: (corpId: string) => void;
  selectedCorpId?: string;
  onSelectCorp: (corpId: string) => void;
  onDropComponent?: (corpId: string, slot: number) => void;
  draggedComponentType?: string | null;
}

export default function CorpArrangement({
  corps,
  components,
  onReorderCorps,
  onRemoveCorp,
  selectedCorpId,
  onSelectCorp,
  onDropComponent,
  draggedComponentType,
}: CorpArrangementProps) {
  const [draggedCorpId, setDraggedCorpId] = useState<string | null>(null);
  const [dropTargetCorpId, setDropTargetCorpId] = useState<string | null>(null);

  const sortedCorps = useMemo(() => {
    return [...corps].sort((a, b) => a.order - b.order);
  }, [corps]);

  const getCorpComponents = (corpId: string) => {
    return components.filter(c => c.position?.corpId === corpId);
  };

  const handleCorpDragStart = (e: React.DragEvent, corpId: string) => {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('type', 'corp');
    e.dataTransfer.setData('corpId', corpId);
    setDraggedCorpId(corpId);
  };

  const handleCorpDragOver = (e: React.DragEvent, targetCorpId: string) => {
    const dragType = e.dataTransfer.types.includes('type') ? 'corp' : 'component';
    
    if (dragType === 'corp') {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      setDropTargetCorpId(targetCorpId);
    }
  };

  const handleCorpDragLeave = (e: React.DragEvent) => {
    if (e.currentTarget === e.target || !e.currentTarget.contains(e.relatedTarget as Node)) {
      setDropTargetCorpId(null);
    }
  };

  const handleCorpDrop = (e: React.DragEvent, targetCorpId: string) => {
    const dragType = e.dataTransfer.getData('type');
    
    if (dragType !== 'corp') return;
    
    e.preventDefault();
    e.stopPropagation();
    setDropTargetCorpId(null);
    
    if (!draggedCorpId || draggedCorpId === targetCorpId) {
      setDraggedCorpId(null);
      return;
    }

    const draggedCorp = corps.find(c => c.id === draggedCorpId);
    const targetCorp = corps.find(c => c.id === targetCorpId);
    
    if (!draggedCorp || !targetCorp) return;

    const reordered = corps.map(corp => {
      if (corp.id === draggedCorpId) {
        return { ...corp, order: targetCorp.order };
      } else if (corp.id === targetCorpId) {
        return { ...corp, order: draggedCorp.order };
      }
      return corp;
    });

    onReorderCorps(reordered);
    setDraggedCorpId(null);
  };

  const handleCorpDragEnd = () => {
    setDraggedCorpId(null);
    setDropTargetCorpId(null);
  };

  const handleComponentDragOver = (e: React.DragEvent, corpId: string, slot: number) => {
    if (!draggedComponentType) return;
    
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.classList.add('bg-primary/10');
  };

  const handleComponentDragLeave = (e: React.DragEvent) => {
    e.currentTarget.classList.remove('bg-primary/10');
  };

  const handleComponentDrop = (e: React.DragEvent, corpId: string, slot: number) => {
    if (!draggedComponentType) return;
    
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.classList.remove('bg-primary/10');
    onDropComponent?.(corpId, slot);
  };

  return (
    <div className="flex gap-4 items-start overflow-x-auto pb-4">
      {sortedCorps.map((corp, idx) => {
        const corpComponents = getCorpComponents(corp.id);
        const maxSlots = corp.dimensions.height === 236 ? 8 : 7;
        const isSelected = selectedCorpId === corp.id;
        const isDraggedOver = dropTargetCorpId === corp.id;
        const isDragging = draggedCorpId === corp.id;
        
        return (
          <div
            key={corp.id}
            draggable
            onDragStart={(e) => handleCorpDragStart(e, corp.id)}
            onDragOver={(e) => handleCorpDragOver(e, corp.id)}
            onDragLeave={handleCorpDragLeave}
            onDrop={(e) => handleCorpDrop(e, corp.id)}
            onDragEnd={handleCorpDragEnd}
            className={`flex-shrink-0 border-2 rounded-lg p-3 transition-all cursor-move ${
              isSelected ? 'border-primary bg-primary/5' : 'border-border'
            } ${isDraggedOver ? 'border-accent bg-accent/10 scale-105' : ''} ${isDragging ? 'opacity-50' : ''}`}
            onClick={() => onSelectCorp(corp.id)}
            data-testid={`corp-${idx}`}
          >
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1">
                <GripVertical className="h-4 w-4 text-muted-foreground cursor-grab active:cursor-grabbing" />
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
              className="space-y-1 pointer-events-none"
              style={{ width: `${corp.dimensions.width * 0.8}px`, minWidth: '60px' }}
            >
              {Array.from({ length: maxSlots }).map((_, slotIdx) => {
                const component = corpComponents.find(c => c.position?.slot === slotIdx);
                return (
                  <div
                    key={slotIdx}
                    className="h-8 border border-dashed border-muted-foreground/30 rounded flex items-center justify-center text-xs transition-colors pointer-events-auto"
                    onDragOver={(e) => handleComponentDragOver(e, corp.id, slotIdx)}
                    onDragLeave={handleComponentDragLeave}
                    onDrop={(e) => handleComponentDrop(e, corp.id, slotIdx)}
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
