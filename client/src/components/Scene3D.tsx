import { useEffect, useRef } from "react";
import * as THREE from "three";
import type { Frame, InteriorItem, Door } from "@shared/schema";

interface Scene3DProps {
  frames: Frame[];
  interiors: InteriorItem[];
  doors: Door[];
  selectedFrameId?: string;
}

export default function Scene3D({ frames, interiors, doors, selectedFrameId }: Scene3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    frameGroup: THREE.Group;
  } | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const width = containerRef.current.clientWidth;
    const height = containerRef.current.clientHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf5f5f5);

    const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 1000);
    camera.position.set(250, 150, 300);
    camera.lookAt(0, 100, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    containerRef.current.appendChild(renderer.domElement);

    // Improved lighting setup
    const hemisphereLight = new THREE.HemisphereLight(0xffffff, 0x444444, 0.5);
    scene.add(hemisphereLight);

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.25);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1.5);
    dirLight.position.set(150, 300, 200);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    dirLight.shadow.camera.near = 0.5;
    dirLight.shadow.camera.far = 1000;
    dirLight.shadow.camera.left = -300;
    dirLight.shadow.camera.right = 300;
    dirLight.shadow.camera.top = 300;
    dirLight.shadow.camera.bottom = -300;
    dirLight.shadow.bias = -0.0001;
    scene.add(dirLight);

    // Floor to receive shadows
    const floorGeo = new THREE.PlaneGeometry(1000, 1000);
    const floorMat = new THREE.ShadowMaterial({ opacity: 0.1 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const gridHelper = new THREE.GridHelper(500, 50, 0xcccccc, 0xeeeeee);
    scene.add(gridHelper);

    const frameGroup = new THREE.Group();
    scene.add(frameGroup);

    sceneRef.current = { scene, camera, renderer, frameGroup };

    const animate = () => {
      requestAnimationFrame(animate);
      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      if (!containerRef.current) return;
      const w = containerRef.current.clientWidth;
      const h = containerRef.current.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (containerRef.current && renderer.domElement) {
        containerRef.current.removeChild(renderer.domElement);
      }
      renderer.dispose();
    };
  }, []);

  // Function to create a realistic hollow frame from 6 panels
  const createFramePanels = (
    width: number,
    height: number,
    depth: number,
    color: string,
    x: number,
    isSelected: boolean
  ): THREE.Group => {
    const panelThickness = 1.8; // 1.8 cm thickness for all panels
    
    // Color mapping with PBR values
    const colorMap: Record<string, { hex: number; roughness: number; metalness: number }> = {
      white: { hex: 0xf4f4f4, roughness: 0.4, metalness: 0.05 },
      beige: { hex: 0xe0d4b8, roughness: 0.5, metalness: 0.05 },
      gray: { hex: 0xa6a6a6, roughness: 0.5, metalness: 0.05 },
    };

    const frameColor = colorMap[color] || colorMap.white;
    const group = new THREE.Group();

    // Create materials
    const outerMaterial = new THREE.MeshStandardMaterial({
      color: frameColor.hex,
      roughness: frameColor.roughness,
      metalness: frameColor.metalness,
    });

    // Slightly darker for interior surfaces (multiply by 0.92)
    const innerColor = new THREE.Color(frameColor.hex).multiplyScalar(0.92);
    const innerMaterial = new THREE.MeshStandardMaterial({
      color: innerColor,
      roughness: frameColor.roughness,
      metalness: frameColor.metalness,
    });

    // Helper to create beveled box with rounded edges
    const createBeveledPanel = (w: number, h: number, d: number): THREE.BufferGeometry => {
      const shape = new THREE.Shape();
      const bevel = 0.2; // Small bevel for realistic edges
      
      shape.moveTo(-w/2 + bevel, -h/2);
      shape.lineTo(w/2 - bevel, -h/2);
      shape.quadraticCurveTo(w/2, -h/2, w/2, -h/2 + bevel);
      shape.lineTo(w/2, h/2 - bevel);
      shape.quadraticCurveTo(w/2, h/2, w/2 - bevel, h/2);
      shape.lineTo(-w/2 + bevel, h/2);
      shape.quadraticCurveTo(-w/2, h/2, -w/2, h/2 - bevel);
      shape.lineTo(-w/2, -h/2 + bevel);
      shape.quadraticCurveTo(-w/2, -h/2, -w/2 + bevel, -h/2);

      return new THREE.ExtrudeGeometry(shape, {
        depth: d,
        bevelEnabled: false,
      });
    };

    // Left panel (side)
    const leftGeo = createBeveledPanel(panelThickness, height, depth);
    const leftPanel = new THREE.Mesh(leftGeo, [outerMaterial, innerMaterial]);
    leftPanel.position.set(x, height / 2, 0);
    leftPanel.rotation.y = Math.PI / 2;
    leftPanel.castShadow = true;
    leftPanel.receiveShadow = true;
    group.add(leftPanel);

    // Right panel (side)
    const rightGeo = createBeveledPanel(panelThickness, height, depth);
    const rightPanel = new THREE.Mesh(rightGeo, [outerMaterial, innerMaterial]);
    rightPanel.position.set(x + width, height / 2, 0);
    rightPanel.rotation.y = Math.PI / 2;
    rightPanel.castShadow = true;
    rightPanel.receiveShadow = true;
    group.add(rightPanel);

    // Top panel
    const topGeo = createBeveledPanel(width - 2 * panelThickness, panelThickness, depth);
    const topPanel = new THREE.Mesh(topGeo, [outerMaterial, innerMaterial]);
    topPanel.position.set(x + width / 2, height - panelThickness / 2, 0);
    topPanel.rotation.x = Math.PI / 2;
    topPanel.castShadow = true;
    topPanel.receiveShadow = true;
    group.add(topPanel);

    // Bottom panel
    const bottomGeo = createBeveledPanel(width - 2 * panelThickness, panelThickness, depth);
    const bottomPanel = new THREE.Mesh(bottomGeo, [outerMaterial, innerMaterial]);
    bottomPanel.position.set(x + width / 2, panelThickness / 2, 0);
    bottomPanel.rotation.x = Math.PI / 2;
    bottomPanel.castShadow = true;
    bottomPanel.receiveShadow = true;
    group.add(bottomPanel);

    // Back panel
    const backGeo = createBeveledPanel(width - 2 * panelThickness, height - 2 * panelThickness, panelThickness);
    const backPanel = new THREE.Mesh(backGeo, [innerMaterial, innerMaterial]);
    backPanel.position.set(x + width / 2, height / 2, -depth / 2 + panelThickness / 2);
    backPanel.castShadow = true;
    backPanel.receiveShadow = true;
    group.add(backPanel);

    // Add blue outline if selected
    if (isSelected) {
      const outlineGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(width, height, depth));
      const outlineMat = new THREE.LineBasicMaterial({ color: 0x2563eb, linewidth: 2 });
      const outline = new THREE.LineSegments(outlineGeo, outlineMat);
      outline.position.set(x + width / 2, height / 2, 0);
      group.add(outline);
    }

    return group;
  };

  useEffect(() => {
    if (!sceneRef.current) return;

    const { frameGroup } = sceneRef.current;
    while (frameGroup.children.length > 0) {
      frameGroup.remove(frameGroup.children[0]);
    }

    const sortedFrames = [...frames].sort((a, b) => a.x - b.x);
    const frameGap = 1; // 1 cm gap between frames

    let currentX = 0;
    sortedFrames.forEach((frame) => {
      const isSelected = selectedFrameId === frame.id;

      if (frame.type === 'regular') {
        // Create realistic hollow frame
        const frameGroup3D = createFramePanels(
          frame.width,
          frame.height,
          frame.depth,
          frame.color,
          currentX,
          isSelected
        );
        frameGroup.add(frameGroup3D);

        // Add interiors
        const frameInteriors = interiors.filter(i => i.frameId === frame.id);
        frameInteriors.forEach(interior => {
          const interiorMat = new THREE.MeshStandardMaterial({ 
            color: 0x8b7355,
            roughness: 0.8,
            metalness: 0.05
          });
          
          if (interior.kind === 'shelf') {
            const shelfGeo = new THREE.BoxGeometry(frame.width - 4, 2, frame.depth - 4);
            const shelfMesh = new THREE.Mesh(shelfGeo, interiorMat);
            shelfMesh.position.set(currentX + frame.width / 2, interior.y, 0);
            shelfMesh.castShadow = true;
            shelfMesh.receiveShadow = true;
            frameGroup.add(shelfMesh);
          } else if (interior.kind === 'drawer') {
            const drawerGeo = new THREE.BoxGeometry(frame.width - 4, 30, frame.depth - 4);
            const drawerMesh = new THREE.Mesh(drawerGeo, interiorMat);
            drawerMesh.position.set(currentX + frame.width / 2, interior.y, 0);
            drawerMesh.castShadow = true;
            drawerMesh.receiveShadow = true;
            frameGroup.add(drawerMesh);
          } else if (interior.kind === 'rail') {
            const railGeo = new THREE.CylinderGeometry(1, 1, frame.width - 10, 16);
            railGeo.rotateZ(Math.PI / 2);
            const railMesh = new THREE.Mesh(railGeo, new THREE.MeshStandardMaterial({ 
              color: 0xcccccc,
              metalness: 0.8,
              roughness: 0.2 
            }));
            railMesh.position.set(currentX + frame.width / 2, interior.y, 0);
            railMesh.castShadow = true;
            railMesh.receiveShadow = true;
            frameGroup.add(railMesh);
          }
        });

        // Add doors
        const frameDoors = doors.filter(d => d.frameId === frame.id);
        frameDoors.forEach(door => {
          const doorColorMap = {
            white: 0xf8f8f8,
            beige: 0xf0e5d8,
            gray: 0xaaaaaa,
            black: 0x222222,
          };
          const doorColor = doorColorMap[door.color];
          
          let doorMat;
          if (door.style === 'mirror') {
            doorMat = new THREE.MeshStandardMaterial({ 
              color: 0xcccccc,
              metalness: 0.9,
              roughness: 0.1 
            });
          } else if (door.style === 'glass') {
            doorMat = new THREE.MeshPhysicalMaterial({ 
              color: doorColor,
              transparent: true,
              opacity: 0.3,
              metalness: 0.1,
              roughness: 0.1,
              transmission: 0.7,
            });
          } else {
            doorMat = new THREE.MeshStandardMaterial({ 
              color: doorColor,
              roughness: 0.7,
              metalness: 0.1 
            });
          }
          
          const doorGeo = new THREE.BoxGeometry(frame.width, frame.height, 1);
          const doorMesh = new THREE.Mesh(doorGeo, doorMat);
          doorMesh.position.set(
            currentX + frame.width / 2,
            frame.height / 2,
            frame.depth / 2 + 1
          );
          doorMesh.castShadow = true;
          doorMesh.receiveShadow = true;
          frameGroup.add(doorMesh);
        });

        currentX += frame.width + frameGap;

      } else {
        // Corner frame (keep existing implementation for now)
        const colorMap = {
          white: 0xf4f4f4,
          beige: 0xe0d4b8,
          gray: 0xa6a6a6,
        };
        const frameColor = colorMap[frame.color];
        const material = new THREE.MeshStandardMaterial({ 
          color: frameColor,
          roughness: 0.5,
          metalness: 0.05,
        });

        const depth = frame.depth;
        const height = frame.height;
        
        const leftLegGeo = new THREE.BoxGeometry(depth, height, depth);
        const leftLegMesh = new THREE.Mesh(leftLegGeo, material);
        leftLegMesh.position.set(currentX + depth / 2, height / 2, depth / 2);
        leftLegMesh.castShadow = true;
        leftLegMesh.receiveShadow = true;
        
        const rightLegGeo = new THREE.BoxGeometry(depth, height, depth);
        const rightLegMesh = new THREE.Mesh(rightLegGeo, material);
        rightLegMesh.position.set(currentX + depth / 2, height / 2, -depth / 2);
        rightLegMesh.castShadow = true;
        rightLegMesh.receiveShadow = true;
        
        if (isSelected) {
          const edges1 = new THREE.EdgesGeometry(leftLegGeo);
          const lineMaterial = new THREE.LineBasicMaterial({ color: 0x2563eb, linewidth: 3 });
          const outline1 = new THREE.LineSegments(edges1, lineMaterial);
          leftLegMesh.add(outline1);
          
          const edges2 = new THREE.EdgesGeometry(rightLegGeo);
          const outline2 = new THREE.LineSegments(edges2, lineMaterial);
          rightLegMesh.add(outline2);
        }
        
        frameGroup.add(leftLegMesh);
        frameGroup.add(rightLegMesh);

        const frameInteriors = interiors.filter(i => i.frameId === frame.id);
        frameInteriors.forEach(interior => {
          const interiorMat = new THREE.MeshStandardMaterial({ 
            color: 0x8b7355,
            roughness: 0.8 
          });
          
          if (interior.kind === 'shelf') {
            const shape = new THREE.Shape();
            shape.moveTo(0, 0);
            shape.lineTo(depth, 0);
            shape.lineTo(depth, depth);
            shape.lineTo(0, 0);
            
            const shelfGeo = new THREE.ExtrudeGeometry(shape, {
              depth: 2,
              bevelEnabled: false,
            });
            const shelfMesh = new THREE.Mesh(shelfGeo, interiorMat);
            shelfMesh.rotation.x = -Math.PI / 2;
            shelfMesh.position.set(currentX, interior.y, -depth);
            shelfMesh.castShadow = true;
            shelfMesh.receiveShadow = true;
            frameGroup.add(shelfMesh);
          }
        });

        currentX += depth + frameGap;
      }
    });

    // Auto-adjust camera to fit all frames
    const totalWidth = sortedFrames.reduce((sum, f) => {
      return sum + (f.type === 'regular' ? f.width : f.depth) + frameGap;
    }, 0);
    
    if (sceneRef.current && totalWidth > 0) {
      sceneRef.current.camera.position.set(
        totalWidth / 2,
        150,
        Math.max(totalWidth * 1.2, 200)
      );
      sceneRef.current.camera.lookAt(totalWidth / 2, 100, 0);
    }

  }, [frames, interiors, doors, selectedFrameId]);

  return (
    <div 
      ref={containerRef} 
      className="w-full h-full bg-muted/20 rounded-lg"
      data-testid="scene-3d"
    />
  );
}
