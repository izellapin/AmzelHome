import { useRef } from "react";
import { animated, useSpring } from "@react-spring/three";
import { Outlines } from "@react-three/drei";
import type { Frame, InteriorItem } from "@shared/schema";
import { InteriorMeshes } from "./InteriorMeshes";
import { getFrameMaterial } from "./materials";
import * as THREE from "three";

interface CornerFrameMeshProps {
  frame: Frame & { type: 'corner' };
  interiors: InteriorItem[];
  isSelected: boolean;
}

export function CornerFrameMesh({ frame, interiors, isSelected }: CornerFrameMeshProps) {
  const groupRef = useRef<THREE.Group>(null);
  const THICKNESS = 1.8;
  const depth = frame.depth;
  const height = frame.height;

  const springs = useSpring({
    position: [frame.x + depth / 2, height / 2, 0] as [number, number, number],
    opacity: 1,
    from: { 
      position: [frame.x + depth / 2, height + 100, 0] as [number, number, number],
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
        <animated.mesh castShadow receiveShadow position={[0, 0, depth / 2]}>
          <boxGeometry args={[depth, height, THICKNESS]} />
          <animated.meshStandardMaterial {...material} opacity={springs.opacity} transparent />
        </animated.mesh>

        <animated.mesh castShadow receiveShadow position={[0, 0, -depth / 2]}>
          <boxGeometry args={[depth, height, THICKNESS]} />
          <animated.meshStandardMaterial {...material} opacity={springs.opacity} transparent />
        </animated.mesh>

        <animated.mesh castShadow receiveShadow position={[-depth / 2 + THICKNESS / 2, 0, 0]}>
          <boxGeometry args={[THICKNESS, height, depth]} />
          <animated.meshStandardMaterial {...material} opacity={springs.opacity} transparent />
        </animated.mesh>

        <animated.mesh castShadow receiveShadow position={[depth / 2 - THICKNESS / 2, 0, 0]}>
          <boxGeometry args={[THICKNESS, height, depth]} />
          <animated.meshStandardMaterial {...material} opacity={springs.opacity} transparent />
        </animated.mesh>

        <animated.mesh castShadow receiveShadow position={[0, height / 2 - THICKNESS / 2, 0]}>
          <boxGeometry args={[depth, THICKNESS, depth]} />
          <animated.meshStandardMaterial {...material} opacity={springs.opacity} transparent />
        </animated.mesh>

        <animated.mesh castShadow receiveShadow position={[0, -(height / 2 - THICKNESS / 2), 0]}>
          <boxGeometry args={[depth, THICKNESS, depth]} />
          <animated.meshStandardMaterial {...material} opacity={springs.opacity} transparent />
        </animated.mesh>

        {isSelected && (
          <Outlines thickness={0.8} color="#3b82f6" opacity={0.8} transparent />
        )}
      </group>

      <InteriorMeshes 
        interiors={interiors}
        frame={frame}
        isCorner={true}
      />
    </animated.group>
  );
}
