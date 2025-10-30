import type { Door, Frame } from "@shared/schema";
import { getDoorMaterial } from "./materials";

interface DoorMeshProps {
  door: Door;
  frame: Frame & { type: 'regular' };
}

export function DoorMesh({ door, frame }: DoorMeshProps) {
  const THICKNESS = 1.8;
  const material = getDoorMaterial(door.style, door.color);

  const isPhysicalMaterial = door.style === 'mirror' || door.style === 'glass';

  return (
    <mesh
      castShadow
      receiveShadow
      position={[0, 0, frame.depth / 2 + THICKNESS / 2]}
    >
      <boxGeometry args={[frame.width, frame.height, THICKNESS]} />
      {isPhysicalMaterial ? (
        <meshPhysicalMaterial {...material} />
      ) : (
        <meshStandardMaterial {...material} />
      )}
    </mesh>
  );
}
