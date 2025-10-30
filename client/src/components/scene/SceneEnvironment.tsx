import { useMemo } from "react";
import * as THREE from "three";

export function SceneEnvironment() {
  const floorTexture = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 1024;
    const ctx = canvas.getContext('2d')!;
    
    const oakBase = '#c19a6b';
    ctx.fillStyle = oakBase;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    
    const grainColors = ['#a67c52', '#b8906d', '#d4b896', '#9f7449'];
    
    for (let i = 0; i < 150; i++) {
      const x = Math.random() * canvas.width;
      const y = Math.random() * canvas.height;
      const length = 80 + Math.random() * 200;
      const width = 1 + Math.random() * 4;
      
      ctx.strokeStyle = grainColors[Math.floor(Math.random() * grainColors.length)];
      ctx.globalAlpha = 0.15 + Math.random() * 0.25;
      ctx.lineWidth = width;
      
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.bezierCurveTo(
        x + length * 0.3, y + (Math.random() - 0.5) * 20,
        x + length * 0.7, y + (Math.random() - 0.5) * 20,
        x + length, y + (Math.random() - 0.5) * 10
      );
      ctx.stroke();
    }
    
    for (let i = 0; i < 60; i++) {
      const x = Math.random() * canvas.width;
      const y = Math.random() * canvas.height;
      const size = 2 + Math.random() * 8;
      
      ctx.fillStyle = grainColors[Math.floor(Math.random() * grainColors.length)];
      ctx.globalAlpha = 0.2 + Math.random() * 0.3;
      ctx.beginPath();
      ctx.arc(x, y, size, 0, Math.PI * 2);
      ctx.fill();
    }
    
    ctx.globalAlpha = 1;
    
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(3, 3);
    return texture;
  }, []);

  return (
    <>
      <mesh 
        rotation={[-Math.PI / 2, 0, 0]} 
        position={[0, 0, 0]} 
        receiveShadow
      >
        <planeGeometry args={[600, 400]} />
        <meshPhysicalMaterial
          map={floorTexture}
          roughness={0.4}
          metalness={0.0}
          clearcoat={0.1}
          clearcoatRoughness={0.3}
          reflectivity={0.3}
        />
      </mesh>

      <mesh 
        position={[0, 130, -100]} 
        receiveShadow
      >
        <planeGeometry args={[600, 260]} />
        <meshStandardMaterial
          color="#d8d8d8"
          roughness={0.9}
          metalness={0.0}
        />
      </mesh>
    </>
  );
}
