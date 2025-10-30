import type { Frame, InteriorItem, Door } from "@shared/schema";
import { RegularFrameMesh } from "./RegularFrameMesh";
import { CornerFrameMesh } from "./CornerFrameMesh";
import { useMemo } from "react";

interface FrameObjectsProps {
  frames: Frame[];
  interiors: InteriorItem[];
  doors: Door[];
  selectedFrameId?: string;
}

export function FrameObjects({ frames, interiors, doors, selectedFrameId }: FrameObjectsProps) {
  const sortedFrames = useMemo(() => {
    return [...frames].sort((a, b) => a.x - b.x);
  }, [frames]);

  return (
    <group>
      {sortedFrames.map((frame) => {
        const isSelected = selectedFrameId === frame.id;
        const frameInteriors = interiors.filter(i => i.frameId === frame.id);
        const frameDoors = doors.filter(d => d.frameId === frame.id);

        if (frame.type === 'regular') {
          return (
            <RegularFrameMesh
              key={frame.id}
              frame={frame}
              interiors={frameInteriors}
              doors={frameDoors}
              isSelected={isSelected}
            />
          );
        } else {
          return (
            <CornerFrameMesh
              key={frame.id}
              frame={frame}
              interiors={frameInteriors}
              isSelected={isSelected}
            />
          );
        }
      })}
    </group>
  );
}
