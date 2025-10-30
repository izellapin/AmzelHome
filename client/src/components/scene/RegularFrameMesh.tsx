import { useRef, useEffect } from "react";
import { animated, useSpring } from "@react-spring/three";
import { Outlines } from "@react-three/drei";
import type { Frame, InteriorItem, Door } from "@shared/schema";
import { DoorMesh } from "./DoorMesh";
import { InteriorMeshes } from "./InteriorMeshes";
import { getFrameMaterial } from "./materials";
import * as THREE from "three";

interface RegularFrameMeshProps {
  frame: Frame & { type: 'regular' };
  interiors: InteriorItem[];
  doors: Door[];
  isSelected: boolean;
}

export function RegularFrameMesh({ frame, interiors, doors, isSelected }: RegularFrameMeshProps) {
  const groupRef = useRef<THREE.Group>(null);
  const THICKNESS = 1.8;

  const springs = useSpring({
    position: [frame.x + frame.width / 2, frame.height / 2, 0] as [number, number, number],
    opacity: 1,
    from: { 
      position: [frame.x + frame.width / 2, frame.height + 100, 0] as [number, number, number],
      opacity: 0 
    },
    config: { mass: 1, tension: 120, friction: 30 },
  });

  const material = getFrameMaterial(frame.color);

  return (
    <animated.group
      ref={groupRef}
      position={springs.position as any}
    >
      <group castShadow receiveShadow>
        <animated.mesh castShadow receiveShadow position={[-(frame.width / 2 - THICKNESS / 2), 0, 0]}>
          <boxGeometry args={[THICKNESS, frame.height, frame.depth]} />
          <animated.meshStandardMaterial {...material} opacity={springs.opacity} transparent />
        </animated.mesh>

        <animated.mesh castShadow receiveShadow position={[frame.width / 2 - THICKNESS / 2, 0, 0]}>
          <boxGeometry args={[THICKNESS, frame.height, frame.depth]} />
          <animated.meshStandardMaterial {...material} opacity={springs.opacity} transparent />
        </animated.mesh>

        <animated.mesh castShadow receiveShadow position={[0, frame.height / 2 - THICKNESS / 2, 0]}>
          <boxGeometry args={[frame.width, THICKNESS, frame.depth]} />
          <animated.meshStandardMaterial {...material} opacity={springs.opacity} transparent />
        </animated.mesh>

        <animated.mesh castShadow receiveShadow position={[0, -(frame.height / 2 - THICKNESS / 2), 0]}>
          <boxGeometry args={[frame.width, THICKNESS, frame.depth]} />
          <animated.meshStandardMaterial {...material} opacity={springs.opacity} transparent />
        </animated.mesh>

        <animated.mesh castShadow receiveShadow position={[0, 0, -(frame.depth / 2 - THICKNESS / 2)]}>
          <boxGeometry args={[frame.width - THICKNESS * 2, frame.height - THICKNESS * 2, THICKNESS]} />
          <animated.meshStandardMaterial {...material} opacity={springs.opacity} transparent />
        </animated.mesh>

        {isSelected && (
          <Outlines thickness={0.8} color="#3b82f6" opacity={0.8} transparent />
        )}
      </group>

      <InteriorMeshes 
        interiors={interiors}
        frame={frame}
      />

      {doors.map(door => (
        <DoorMesh
          key={door.id}
          door={door}
          frame={frame}
        />
      ))}
    </animated.group>
  );
}
