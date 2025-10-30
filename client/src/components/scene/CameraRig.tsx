import { useThree, useFrame } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import type { Frame } from "@shared/schema";

interface CameraRigProps {
  totalWidth: number;
  maxHeight: number;
  selectedFrameId?: string;
  frames: Frame[];
}

export function CameraRig({ totalWidth, maxHeight, selectedFrameId, frames }: CameraRigProps) {
  const { camera } = useThree();
  const targetPosition = useRef(new THREE.Vector3());
  const targetLookAt = useRef(new THREE.Vector3());

  useEffect(() => {
    if (selectedFrameId) {
      const selectedFrame = frames.find(f => f.id === selectedFrameId);
      if (selectedFrame) {
        const frameX = selectedFrame.type === 'regular' 
          ? selectedFrame.x + selectedFrame.width / 2
          : selectedFrame.x + selectedFrame.depth / 2;
        const frameY = selectedFrame.height / 2;
        
        targetPosition.current.set(
          frameX,
          frameY + 80,
          selectedFrame.depth + 120
        );
        targetLookAt.current.set(frameX, frameY, 0);
      }
    } else if (totalWidth > 0) {
      targetPosition.current.set(
        totalWidth / 2,
        maxHeight * 0.8,
        totalWidth * 1.5
      );
      targetLookAt.current.set(totalWidth / 2, maxHeight / 2, 0);
    }
  }, [selectedFrameId, totalWidth, maxHeight, frames]);

  useFrame(() => {
    camera.position.lerp(targetPosition.current, 0.05);
    
    const currentLookAt = new THREE.Vector3();
    camera.getWorldDirection(currentLookAt);
    currentLookAt.multiplyScalar(100).add(camera.position);
    currentLookAt.lerp(targetLookAt.current, 0.05);
    camera.lookAt(currentLookAt);
  });

  return null;
}
