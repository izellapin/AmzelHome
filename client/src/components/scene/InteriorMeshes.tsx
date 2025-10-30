import type { InteriorItem, Frame } from "@shared/schema";
import * as THREE from "three";

interface InteriorMeshesProps {
  interiors: InteriorItem[];
  frame: Frame;
  isCorner?: boolean;
}

export function InteriorMeshes({ interiors, frame, isCorner = false }: InteriorMeshesProps) {
  const THICKNESS = 1.8;
  
  const woodMaterial = {
    color: "#8b7355",
    roughness: 0.7,
    metalness: 0.0,
  };

  const metalMaterial = {
    color: "#c0c0c0",
    roughness: 0.2,
    metalness: 0.8,
  };

  if (isCorner && frame.type === 'corner') {
    return (
      <>
        {interiors.map((interior, index) => {
          if (interior.kind === 'shelf') {
            const depth = frame.depth;
            const shapePoints: THREE.Vector2[] = [
              new THREE.Vector2(0, 0),
              new THREE.Vector2(depth - THICKNESS, 0),
              new THREE.Vector2(depth - THICKNESS, depth - THICKNESS),
            ];
            const shape = new THREE.Shape(shapePoints);

            return (
              <mesh
                key={interior.id || index}
                castShadow
                receiveShadow
                position={[0, interior.y - frame.height / 2, 0]}
                rotation={[-Math.PI / 2, 0, 0]}
              >
                <extrudeGeometry args={[shape, { depth: THICKNESS, bevelEnabled: false }]} />
                <meshStandardMaterial {...woodMaterial} />
              </mesh>
            );
          }
          return null;
        })}
      </>
    );
  }

  if (frame.type === 'regular') {
    return (
      <>
        {interiors.map((interior, index) => {
          const yPos = interior.y - frame.height / 2;

          if (interior.kind === 'shelf') {
            return (
              <mesh
                key={interior.id || index}
                castShadow
                receiveShadow
                position={[0, yPos, 0]}
              >
                <boxGeometry args={[frame.width - THICKNESS * 2, THICKNESS, frame.depth - THICKNESS * 2]} />
                <meshStandardMaterial {...woodMaterial} />
              </mesh>
            );
          } else if (interior.kind === 'drawer') {
            return (
              <group key={interior.id || index}>
                <mesh
                  castShadow
                  receiveShadow
                  position={[0, yPos, 0]}
                >
                  <boxGeometry args={[frame.width - THICKNESS * 2, 25, frame.depth - THICKNESS * 2]} />
                  <meshStandardMaterial {...woodMaterial} />
                </mesh>
                <mesh
                  castShadow
                  receiveShadow
                  position={[0, yPos, frame.depth / 2 - THICKNESS]}
                >
                  <boxGeometry args={[frame.width - THICKNESS * 2, 20, THICKNESS]} />
                  <meshStandardMaterial {...woodMaterial} />
                </mesh>
              </group>
            );
          } else if (interior.kind === 'rail') {
            return (
              <mesh
                key={interior.id || index}
                castShadow
                receiveShadow
                position={[0, yPos, 0]}
                rotation={[0, 0, Math.PI / 2]}
              >
                <cylinderGeometry args={[1, 1, frame.width - THICKNESS * 4, 16]} />
                <meshStandardMaterial {...metalMaterial} />
              </mesh>
            );
          } else if (interior.kind === 'basket') {
            return (
              <group key={interior.id || index}>
                <mesh
                  castShadow
                  receiveShadow
                  position={[0, yPos, 0]}
                >
                  <boxGeometry args={[frame.width - THICKNESS * 2, 1, frame.depth - THICKNESS * 2]} />
                  <meshStandardMaterial {...metalMaterial} />
                </mesh>
                <mesh
                  castShadow
                  receiveShadow
                  position={[-(frame.width / 2 - THICKNESS), yPos + 10, 0]}
                >
                  <boxGeometry args={[1, 20, frame.depth - THICKNESS * 2]} />
                  <meshStandardMaterial {...metalMaterial} />
                </mesh>
                <mesh
                  castShadow
                  receiveShadow
                  position={[frame.width / 2 - THICKNESS, yPos + 10, 0]}
                >
                  <boxGeometry args={[1, 20, frame.depth - THICKNESS * 2]} />
                  <meshStandardMaterial {...metalMaterial} />
                </mesh>
              </group>
            );
          }
          return null;
        })}
      </>
    );
  }

  return null;
}
