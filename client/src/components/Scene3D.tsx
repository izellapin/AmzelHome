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
    containerRef.current.appendChild(renderer.domElement);

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
    dirLight.position.set(200, 300, 200);
    dirLight.castShadow = true;
    scene.add(dirLight);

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

  useEffect(() => {
    if (!sceneRef.current) return;

    const { frameGroup } = sceneRef.current;
    while (frameGroup.children.length > 0) {
      frameGroup.remove(frameGroup.children[0]);
    }

    const sortedFrames = [...frames].sort((a, b) => a.x - b.x);

    sortedFrames.forEach((frame) => {
      const isSelected = selectedFrameId === frame.id;
      const colorMap = {
        white: 0xf0f0f0,
        beige: 0xe8d7c3,
        gray: 0x999999,
      };
      
      const frameColor = colorMap[frame.color];
      const material = new THREE.MeshStandardMaterial({ 
        color: frameColor,
        roughness: 0.7,
        metalness: 0.1,
      });

      if (frame.type === 'regular') {
        const geometry = new THREE.BoxGeometry(frame.width, frame.height, frame.depth);
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(frame.x + frame.width / 2, frame.height / 2, 0);
        
        if (isSelected) {
          const edges = new THREE.EdgesGeometry(geometry);
          const lineMaterial = new THREE.LineBasicMaterial({ color: 0x2563eb, linewidth: 3 });
          const outline = new THREE.LineSegments(edges, lineMaterial);
          mesh.add(outline);
        }

        const edgesGeo = new THREE.EdgesGeometry(geometry);
        const edgesMat = new THREE.LineBasicMaterial({ color: 0x666666 });
        const edges = new THREE.LineSegments(edgesGeo, edgesMat);
        mesh.add(edges);
        
        frameGroup.add(mesh);

        const frameInteriors = interiors.filter(i => i.frameId === frame.id);
        frameInteriors.forEach(interior => {
          const interiorMat = new THREE.MeshStandardMaterial({ 
            color: 0x8b7355,
            roughness: 0.8 
          });
          
          if (interior.kind === 'shelf') {
            const shelfGeo = new THREE.BoxGeometry(frame.width - 4, 2, frame.depth - 4);
            const shelfMesh = new THREE.Mesh(shelfGeo, interiorMat);
            shelfMesh.position.set(
              frame.x + frame.width / 2,
              interior.y,
              0
            );
            frameGroup.add(shelfMesh);
          } else if (interior.kind === 'drawer') {
            const drawerGeo = new THREE.BoxGeometry(frame.width - 4, 30, frame.depth - 4);
            const drawerMesh = new THREE.Mesh(drawerGeo, interiorMat);
            drawerMesh.position.set(
              frame.x + frame.width / 2,
              interior.y,
              0
            );
            frameGroup.add(drawerMesh);
          } else if (interior.kind === 'rail') {
            const railGeo = new THREE.CylinderGeometry(1, 1, frame.width - 10, 16);
            railGeo.rotateZ(Math.PI / 2);
            const railMesh = new THREE.Mesh(railGeo, new THREE.MeshStandardMaterial({ 
              color: 0xcccccc,
              metalness: 0.8,
              roughness: 0.2 
            }));
            railMesh.position.set(
              frame.x + frame.width / 2,
              interior.y,
              0
            );
            frameGroup.add(railMesh);
          }
        });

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
            frame.x + frame.width / 2,
            frame.height / 2,
            frame.depth / 2 + 1
          );
          frameGroup.add(doorMesh);
        });

      } else {
        const depth = frame.depth;
        const height = frame.height;
        
        const leftLegGeo = new THREE.BoxGeometry(depth, height, depth);
        const leftLegMesh = new THREE.Mesh(leftLegGeo, material);
        leftLegMesh.position.set(frame.x + depth / 2, height / 2, depth / 2);
        
        const rightLegGeo = new THREE.BoxGeometry(depth, height, depth);
        const rightLegMesh = new THREE.Mesh(rightLegGeo, material);
        rightLegMesh.position.set(frame.x + depth / 2, height / 2, -depth / 2);
        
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
            shelfMesh.position.set(frame.x, interior.y, -depth);
            frameGroup.add(shelfMesh);
          }
        });
      }
    });

    const totalWidth = sortedFrames.reduce((sum, f) => {
      return sum + (f.type === 'regular' ? f.width : f.depth);
    }, 0);
    
    if (sceneRef.current && totalWidth > 0) {
      sceneRef.current.camera.position.set(
        totalWidth / 2,
        150,
        totalWidth * 1.2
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
