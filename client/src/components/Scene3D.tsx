import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { Frame, InteriorItem, Door } from "@shared/schema";
import { CORNER_FRAME_WIDTH } from "@shared/schema";

interface Scene3DProps {
  frames: Frame[];
  interiors: InteriorItem[];
  doors: Door[];
  selectedFrameId?: string;
  onReorderFrames?: (frameIds: string[]) => void;
  onSelectFrame?: (frameId: string) => void;
}

// Helper function to get frame width
function getFrameWidth(frame: Frame): number {
  if (frame.type === 'regular') {
    return frame.width;
  } else {
    return CORNER_FRAME_WIDTH;
  }
}

export default function Scene3D({ 
  frames, 
  interiors, 
  doors, 
  selectedFrameId,
  onReorderFrames,
  onSelectFrame 
}: Scene3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    frameGroup: THREE.Group;
    controls: OrbitControls;
  } | null>(null);
  
  const dragStateRef = useRef<{
    isDragging: boolean;
    draggedFrameId: string | null;
    draggedFrame: Frame | null;
    slots: { index: number; x: number; midpoint: number }[];
    currentSlotIndex: number;
    ghostMesh: THREE.Object3D | null;
  }>({
    isDragging: false,
    draggedFrameId: null,
    draggedFrame: null,
    slots: [],
    currentSlotIndex: 0,
    ghostMesh: null,
  });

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

    // Professional lighting setup
    const hemisphereLight = new THREE.HemisphereLight(0xffffff, 0x444444, 0.5);
    scene.add(hemisphereLight);

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.3);
    scene.add(ambientLight);

    // Main directional light with soft shadows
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

    // Fill light from opposite side
    const fillLight = new THREE.DirectionalLight(0xffffff, 0.4);
    fillLight.position.set(-100, 200, -100);
    scene.add(fillLight);

    // Floor to receive shadows - much bigger to accommodate many frames
    const floorGeo = new THREE.PlaneGeometry(3000, 3000);
    const floorMat = new THREE.ShadowMaterial({ opacity: 0.15 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    // Larger grid positioned to start from corner
    const gridHelper = new THREE.GridHelper(3000, 100, 0xcccccc, 0xeeeeee);
    gridHelper.position.set(1500, 0, 0); // Offset to start from corner
    scene.add(gridHelper);

    const frameGroup = new THREE.Group();
    scene.add(frameGroup);

    // Add OrbitControls for camera interaction
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.minDistance = 50;
    controls.maxDistance = 800;
    controls.maxPolarAngle = Math.PI / 2; // Prevent camera from going below ground
    controls.target.set(0, 100, 0);
    controls.update();

    sceneRef.current = { scene, camera, renderer, frameGroup, controls };

    // Raycaster for drag-and-drop
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0); // XZ plane at y=0
    const planeIntersectPoint = new THREE.Vector3();

    const getMousePosition = (event: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const findFrameUnderMouse = (): string | null => {
      raycaster.setFromCamera(mouse, camera);
      const intersects = raycaster.intersectObjects(frameGroup.children, true);
      
      for (const intersect of intersects) {
        let obj: THREE.Object3D | null = intersect.object;
        while (obj) {
          if (obj.userData.frameId) {
            return obj.userData.frameId;
          }
          obj = obj.parent;
        }
      }
      return null;
    };

    // Calculate valid slots for frame placement
    const calculateSlots = (draggedFrameId: string) => {
      const draggedFrame = frames.find(f => f.id === draggedFrameId);
      if (!draggedFrame) return [];
      
      // Get all frames except the dragged one, sorted by X
      const otherFrames = frames
        .filter(f => f.id !== draggedFrameId)
        .sort((a, b) => a.x - b.x);
      
      const slots: { index: number; x: number; midpoint: number }[] = [];
      
      // Slot 0: Before all frames
      slots.push({
        index: 0,
        x: 0,
        midpoint: 0
      });
      
      // Calculate cumulative positions correctly
      const recalculatedSlots: { index: number; x: number; midpoint: number }[] = [];
      let x = 0;
      
      for (let i = 0; i <= otherFrames.length; i++) {
        recalculatedSlots.push({
          index: i,
          x: x,
          midpoint: 0 // Will calculate after
        });
        
        if (i < otherFrames.length) {
          const frame = otherFrames[i];
          // Get width based on frame type (regular has width property, corner uses constant)
          x += getFrameWidth(frame);
        }
      }
      
      // Calculate midpoints
      for (let i = 0; i < recalculatedSlots.length; i++) {
        if (i === recalculatedSlots.length - 1) {
          recalculatedSlots[i].midpoint = recalculatedSlots[i].x + 1000; // Far to the right
        } else {
          recalculatedSlots[i].midpoint = (recalculatedSlots[i].x + recalculatedSlots[i + 1].x) / 2;
        }
      }
      
      return recalculatedSlots;
    };

    const onMouseDown = (event: MouseEvent) => {
      if (event.button !== 0) return; // Only left mouse button
      
      getMousePosition(event);
      const frameId = findFrameUnderMouse();
      
      if (frameId && onSelectFrame) {
        onSelectFrame(frameId);
        
        const frame = frames.find(f => f.id === frameId);
        if (frame) {
          // Calculate slots for drag
          const slots = calculateSlots(frameId);
          const currentIndex = frames.filter(f => f.id !== frameId).filter(f => f.x < frame.x).length;
          
          dragStateRef.current = {
            isDragging: true,
            draggedFrameId: frameId,
            draggedFrame: frame,
            slots,
            currentSlotIndex: currentIndex,
            ghostMesh: null,
          };
          controls.enabled = false; // Disable orbit controls while dragging
          renderer.domElement.style.cursor = 'grabbing';
        }
      }
    };

    const onMouseMove = (event: MouseEvent) => {
      getMousePosition(event);
      
      if (dragStateRef.current.isDragging && dragStateRef.current.draggedFrameId && dragStateRef.current.draggedFrame) {
        raycaster.setFromCamera(mouse, camera);
        raycaster.ray.intersectPlane(plane, planeIntersectPoint);
        
        const mouseX = planeIntersectPoint.x;
        const slots = dragStateRef.current.slots;
        
        // Find nearest slot based on mouse position using midpoints for better precision
        let nearestSlotIndex = 0;
        
        for (let i = 0; i < slots.length; i++) {
          if (mouseX < slots[i].midpoint) {
            nearestSlotIndex = i;
            break;
          }
          if (i === slots.length - 1) {
            nearestSlotIndex = slots.length - 1;
          }
        }
        
        // Update ghost if slot changed OR if ghost doesn't exist yet (prevents constant recreation)
        if (nearestSlotIndex !== dragStateRef.current.currentSlotIndex || !dragStateRef.current.ghostMesh) {
          dragStateRef.current.currentSlotIndex = nearestSlotIndex;
          
          // Remove old ghost if exists
          if (dragStateRef.current.ghostMesh && frameGroup.children.includes(dragStateRef.current.ghostMesh)) {
            frameGroup.remove(dragStateRef.current.ghostMesh);
          }
          
          // Create ghost preview at snap position
          const frame = dragStateRef.current.draggedFrame;
          const snappedX = slots[nearestSlotIndex].x;
          
          const ghostMaterial = new THREE.MeshBasicMaterial({
            color: 0x4ade80,
            transparent: true,
            opacity: 0.3,
            wireframe: false
          });
          
          // Get width based on frame type
          const frameWidth = getFrameWidth(frame);
          const frameHeight = frame.height;
          const frameDepth = frame.depth;
          
          const ghostGeo = new THREE.BoxGeometry(frameWidth, frameHeight, frameDepth);
          const ghostMesh = new THREE.Mesh(ghostGeo, ghostMaterial);
          ghostMesh.position.set(snappedX + frameWidth / 2, frameHeight / 2, 0);
          
          // Add edges for better visibility
          const edges = new THREE.EdgesGeometry(ghostGeo);
          const edgeLine = new THREE.LineSegments(
            edges,
            new THREE.LineBasicMaterial({ color: 0x22c55e, linewidth: 2 })
          );
          ghostMesh.add(edgeLine);
          
          frameGroup.add(ghostMesh);
          dragStateRef.current.ghostMesh = ghostMesh;
        }
        
      } else {
        // Update cursor when hovering over frames
        const frameId = findFrameUnderMouse();
        renderer.domElement.style.cursor = frameId ? 'grab' : 'default';
      }
    };

    const onMouseUp = () => {
      if (dragStateRef.current.isDragging && dragStateRef.current.draggedFrameId) {
        // Remove ghost mesh
        if (dragStateRef.current.ghostMesh && frameGroup.children.includes(dragStateRef.current.ghostMesh)) {
          frameGroup.remove(dragStateRef.current.ghostMesh);
        }
        
        // Now perform the actual reorder based on final slot index
        const finalSlotIndex = dragStateRef.current.currentSlotIndex;
        const otherFrames = frames
          .filter(f => f.id !== dragStateRef.current.draggedFrameId)
          .sort((a, b) => a.x - b.x);
        
        const newFrameOrder: string[] = [];
        for (let i = 0; i <= otherFrames.length; i++) {
          if (i === finalSlotIndex) {
            newFrameOrder.push(dragStateRef.current.draggedFrameId!);
          }
          if (i < otherFrames.length) {
            newFrameOrder.push(otherFrames[i].id);
          }
        }
        
        // Call onReorderFrames to finalize the position
        if (onReorderFrames) {
          onReorderFrames(newFrameOrder);
        }
        
        dragStateRef.current.isDragging = false;
        dragStateRef.current.draggedFrameId = null;
        dragStateRef.current.draggedFrame = null;
        dragStateRef.current.ghostMesh = null;
        controls.enabled = true; // Re-enable orbit controls
        renderer.domElement.style.cursor = 'default';
      }
    };

    renderer.domElement.addEventListener('mousedown', onMouseDown);
    renderer.domElement.addEventListener('mousemove', onMouseMove);
    renderer.domElement.addEventListener('mouseup', onMouseUp);
    renderer.domElement.addEventListener('mouseleave', onMouseUp);

    const animate = () => {
      requestAnimationFrame(animate);
      controls.update(); // Update controls for damping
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
      renderer.domElement.removeEventListener('mousedown', onMouseDown);
      renderer.domElement.removeEventListener('mousemove', onMouseMove);
      renderer.domElement.removeEventListener('mouseup', onMouseUp);
      renderer.domElement.removeEventListener('mouseleave', onMouseUp);
      controls.dispose();
      if (containerRef.current && renderer.domElement) {
        containerRef.current.removeChild(renderer.domElement);
      }
      renderer.dispose();
    };
  }, [frames, onSelectFrame, onReorderFrames]);

  // Create realistic hollow wardrobe frame from individual panels
  const createRealisticFrame = (
    width: number,
    height: number,
    depth: number,
    color: string,
    x: number,
    isSelected: boolean,
    frameId: string
  ): THREE.Group => {
    const panelThickness = 1.8;
    const group = new THREE.Group();
    group.userData.frameId = frameId; // Add frame ID for raycasting

    // PBR color definitions - pure white for white frames
    const colorDefs: Record<string, { outer: number; inner: number; roughness: number }> = {
      white: { outer: 0xffffff, inner: 0xf5f5f5, roughness: 0.4 },
      beige: { outer: 0xe0d4b8, inner: 0xcec2a8, roughness: 0.5 },
      gray: { outer: 0xa6a6a6, inner: 0x989898, roughness: 0.5 },
    };

    const colorDef = colorDefs[color] || colorDefs.white;

    // Outer material (visible surfaces)
    const outerMat = new THREE.MeshStandardMaterial({
      color: colorDef.outer,
      roughness: colorDef.roughness,
      metalness: 0.05,
    });

    // Inner material (interior surfaces - darker)
    const innerMat = new THREE.MeshStandardMaterial({
      color: colorDef.inner,
      roughness: colorDef.roughness,
      metalness: 0.05,
    });

    // LEFT SIDE PANEL
    const leftPanel = new THREE.Mesh(
      new THREE.BoxGeometry(panelThickness, height, depth),
      [outerMat, outerMat, outerMat, outerMat, outerMat, innerMat]
    );
    leftPanel.position.set(x + panelThickness / 2, height / 2, 0);
    leftPanel.castShadow = true;
    leftPanel.receiveShadow = true;
    group.add(leftPanel);

    // RIGHT SIDE PANEL
    const rightPanel = new THREE.Mesh(
      new THREE.BoxGeometry(panelThickness, height, depth),
      [outerMat, outerMat, outerMat, outerMat, innerMat, outerMat]
    );
    rightPanel.position.set(x + width - panelThickness / 2, height / 2, 0);
    rightPanel.castShadow = true;
    rightPanel.receiveShadow = true;
    group.add(rightPanel);

    // TOP PANEL
    const topPanel = new THREE.Mesh(
      new THREE.BoxGeometry(width - 2 * panelThickness, panelThickness, depth),
      [outerMat, outerMat, outerMat, innerMat, outerMat, outerMat]
    );
    topPanel.position.set(x + width / 2, height - panelThickness / 2, 0);
    topPanel.castShadow = true;
    topPanel.receiveShadow = true;
    group.add(topPanel);

    // BOTTOM PANEL (PLINTH)
    const bottomPanel = new THREE.Mesh(
      new THREE.BoxGeometry(width - 2 * panelThickness, panelThickness, depth),
      [outerMat, outerMat, outerMat, outerMat, outerMat, outerMat]
    );
    bottomPanel.position.set(x + width / 2, panelThickness / 2, 0);
    bottomPanel.castShadow = true;
    bottomPanel.receiveShadow = true;
    group.add(bottomPanel);

    // BACK PANEL (thinner, interior surface)
    const backPanel = new THREE.Mesh(
      new THREE.BoxGeometry(width - 2 * panelThickness, height - 2 * panelThickness, panelThickness),
      innerMat
    );
    backPanel.position.set(x + width / 2, height / 2, -depth / 2 + panelThickness / 2);
    backPanel.castShadow = true;
    backPanel.receiveShadow = true;
    group.add(backPanel);

    // Add subtle edge lines for realism
    const addEdges = (mesh: THREE.Mesh, color: number = 0x666666) => {
      const edges = new THREE.EdgesGeometry(mesh.geometry);
      const line = new THREE.LineSegments(
        edges,
        new THREE.LineBasicMaterial({ color, opacity: 0.3, transparent: true })
      );
      mesh.add(line);
    };

    addEdges(leftPanel);
    addEdges(rightPanel);
    addEdges(topPanel);
    addEdges(bottomPanel);
    addEdges(backPanel, 0x555555);

    // Selection highlight
    if (isSelected) {
      const highlightGeo = new THREE.BoxGeometry(width + 0.5, height + 0.5, depth + 0.5);
      const highlightEdges = new THREE.EdgesGeometry(highlightGeo);
      const highlightLine = new THREE.LineSegments(
        highlightEdges,
        new THREE.LineBasicMaterial({ color: 0x2563eb, linewidth: 2 })
      );
      highlightLine.position.set(x + width / 2, height / 2, 0);
      group.add(highlightLine);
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

    sortedFrames.forEach((frame) => {
      const isSelected = selectedFrameId === frame.id;
      const isDragging = dragStateRef.current.isDragging && dragStateRef.current.draggedFrameId === frame.id;

      if (frame.type === 'regular') {
        // Create realistic hollow frame using the frame's X position
        const frameGroup3D = createRealisticFrame(
          frame.width,
          frame.height,
          frame.depth,
          frame.color,
          frame.x,
          isSelected,
          frame.id
        );
        
        // Hide the frame if it's being dragged (show only ghost)
        if (isDragging) {
          frameGroup3D.visible = false;
        }
        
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
            const shelfGeo = new THREE.BoxGeometry(frame.width - 5, 1.8, frame.depth - 5);
            const shelfMesh = new THREE.Mesh(shelfGeo, interiorMat);
            shelfMesh.position.set(frame.x + frame.width / 2, interior.y, 0);
            shelfMesh.castShadow = true;
            shelfMesh.receiveShadow = true;
            frameGroup.add(shelfMesh);
          } else if (interior.kind === 'drawer') {
            const drawerGeo = new THREE.BoxGeometry(frame.width - 5, 30, frame.depth - 5);
            const drawerMesh = new THREE.Mesh(drawerGeo, interiorMat);
            drawerMesh.position.set(frame.x + frame.width / 2, interior.y, 0);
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
            railMesh.position.set(frame.x + frame.width / 2, interior.y, 0);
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
              roughness: 0.6,
              metalness: 0.05 
            });
          }
          
          const frameWidth = getFrameWidth(frame);
          const doorGeo = new THREE.BoxGeometry(frameWidth, frame.height, 1.5);
          const doorMesh = new THREE.Mesh(doorGeo, doorMat);
          doorMesh.position.set(
            frame.x + frameWidth / 2,
            frame.height / 2,
            frame.depth / 2 + 1.5
          );
          doorMesh.castShadow = true;
          doorMesh.receiveShadow = true;
          frameGroup.add(doorMesh);
        });

      } else {
        // L-shaped Corner frame - two equal perpendicular arms like IKEA PAX corner unit
        // Each arm is 'armWidth' wide and 'armDepth' deep
        const colorDefs: Record<string, { outer: number; inner: number; roughness: number }> = {
          white: { outer: 0xffffff, inner: 0xf5f5f5, roughness: 0.4 },
          beige: { outer: 0xe0d4b8, inner: 0xcec2a8, roughness: 0.5 },
          gray: { outer: 0xa6a6a6, inner: 0x989898, roughness: 0.5 },
        };
        const colorDef = colorDefs[frame.color] || colorDefs.white;
        
        const panelThickness = 1.8;
        // Corner frame: each arm is armWidth wide and armDepth deep
        // armWidth comes from the standard corner frame width
        const armWidth = CORNER_FRAME_WIDTH;
        const armDepth = frame.depth;
        const height = frame.height;
        
        const outerMat = new THREE.MeshStandardMaterial({ 
          color: colorDef.outer,
          roughness: colorDef.roughness,
          metalness: 0.05,
        });
        
        const innerMat = new THREE.MeshStandardMaterial({ 
          color: colorDef.inner,
          roughness: colorDef.roughness,
          metalness: 0.05,
        });

        const cornerGroup = new THREE.Group();
        cornerGroup.userData.frameId = frame.id;
        
        // L-SHAPE FRONT ARM (extends forward along +Z axis, armWidth wide, armDepth deep)
        // Left side panel of front arm
        const frontLeftPanel = new THREE.Mesh(
          new THREE.BoxGeometry(panelThickness, height, armDepth),
          [outerMat, outerMat, outerMat, outerMat, outerMat, innerMat]
        );
        frontLeftPanel.position.set(frame.x + panelThickness / 2, height / 2, armDepth / 2);
        frontLeftPanel.castShadow = true;
        frontLeftPanel.receiveShadow = true;
        cornerGroup.add(frontLeftPanel);
        
        // Right side panel of front arm
        const frontRightPanel = new THREE.Mesh(
          new THREE.BoxGeometry(panelThickness, height, armDepth),
          [outerMat, outerMat, outerMat, outerMat, innerMat, outerMat]
        );
        frontRightPanel.position.set(frame.x + armWidth - panelThickness / 2, height / 2, armDepth / 2);
        frontRightPanel.castShadow = true;
        frontRightPanel.receiveShadow = true;
        cornerGroup.add(frontRightPanel);
        
        // Front face panel of front arm (closes the exterior)
        const frontFacePanel = new THREE.Mesh(
          new THREE.BoxGeometry(armWidth - 2 * panelThickness, height, panelThickness),
          outerMat
        );
        frontFacePanel.position.set(frame.x + armWidth / 2, height / 2, armDepth - panelThickness / 2);
        frontFacePanel.castShadow = true;
        frontFacePanel.receiveShadow = true;
        cornerGroup.add(frontFacePanel);
        
        // L-SHAPE SIDE ARM (extends sideways along -Z axis, armWidth wide, armDepth deep)
        // Back panel of side arm (exterior face)
        const sideBackPanel = new THREE.Mesh(
          new THREE.BoxGeometry(armWidth - 2 * panelThickness, height, panelThickness),
          outerMat
        );
        sideBackPanel.position.set(frame.x + armWidth / 2, height / 2, -armDepth + panelThickness / 2);
        sideBackPanel.castShadow = true;
        sideBackPanel.receiveShadow = true;
        cornerGroup.add(sideBackPanel);
        
        // Left side panel of side arm
        const sideLeftPanel = new THREE.Mesh(
          new THREE.BoxGeometry(panelThickness, height, armDepth - panelThickness),
          [outerMat, innerMat, outerMat, outerMat, outerMat, outerMat]
        );
        sideLeftPanel.position.set(frame.x + panelThickness / 2, height / 2, -armDepth / 2 + panelThickness / 2);
        sideLeftPanel.castShadow = true;
        sideLeftPanel.receiveShadow = true;
        cornerGroup.add(sideLeftPanel);
        
        // Right side panel of side arm (shared with front arm)
        const sideRightPanel = new THREE.Mesh(
          new THREE.BoxGeometry(panelThickness, height, armDepth - 2 * panelThickness),
          [outerMat, outerMat, outerMat, outerMat, innerMat, outerMat]
        );
        sideRightPanel.position.set(frame.x + armWidth - panelThickness / 2, height / 2, -armDepth / 2);
        sideRightPanel.castShadow = true;
        sideRightPanel.receiveShadow = true;
        cornerGroup.add(sideRightPanel);
        
        // Top panels - two separate rectangles forming L-shape (not overlapping)
        // Top panel for front arm (armWidth wide x armDepth deep)
        const topPanelFront = new THREE.Mesh(
          new THREE.BoxGeometry(armWidth, panelThickness, armDepth),
          [outerMat, outerMat, outerMat, innerMat, outerMat, outerMat]
        );
        topPanelFront.position.set(frame.x + armWidth / 2, height - panelThickness / 2, armDepth / 2);
        topPanelFront.castShadow = true;
        topPanelFront.receiveShadow = true;
        cornerGroup.add(topPanelFront);
        
        // Top panel for side arm (armWidth wide x armDepth deep, excluding overlap)
        const topPanelSide = new THREE.Mesh(
          new THREE.BoxGeometry(armWidth, panelThickness, armDepth),
          [outerMat, outerMat, outerMat, innerMat, outerMat, outerMat]
        );
        topPanelSide.position.set(frame.x + armWidth / 2, height - panelThickness / 2, -armDepth / 2);
        topPanelSide.castShadow = true;
        topPanelSide.receiveShadow = true;
        cornerGroup.add(topPanelSide);
        
        // Bottom panels - two separate rectangles forming L-shape
        // Bottom panel for front arm
        const bottomPanelFront = new THREE.Mesh(
          new THREE.BoxGeometry(armWidth, panelThickness, armDepth),
          outerMat
        );
        bottomPanelFront.position.set(frame.x + armWidth / 2, panelThickness / 2, armDepth / 2);
        bottomPanelFront.castShadow = true;
        bottomPanelFront.receiveShadow = true;
        cornerGroup.add(bottomPanelFront);
        
        // Bottom panel for side arm
        const bottomPanelSide = new THREE.Mesh(
          new THREE.BoxGeometry(armWidth, panelThickness, armDepth),
          outerMat
        );
        bottomPanelSide.position.set(frame.x + armWidth / 2, panelThickness / 2, -armDepth / 2);
        bottomPanelSide.castShadow = true;
        bottomPanelSide.receiveShadow = true;
        cornerGroup.add(bottomPanelSide);
        
        // Add edge lines for realism
        [frontLeftPanel, frontRightPanel, frontFacePanel, sideBackPanel, sideLeftPanel, sideRightPanel, 
         topPanelFront, topPanelSide, bottomPanelFront, bottomPanelSide].forEach(panel => {
          const edges = new THREE.EdgesGeometry(panel.geometry);
          const edgeLine = new THREE.LineSegments(
            edges,
            new THREE.LineBasicMaterial({ color: 0x666666, opacity: 0.3, transparent: true })
          );
          panel.add(edgeLine);
        });
        
        // Selection highlight - blue outline around L-shaped footprint
        if (isSelected) {
          // Create L-shaped selection outline
          const highlightMat = new THREE.LineBasicMaterial({ color: 0x2563eb, linewidth: 3 });
          
          // Front arm outline
          const frontArmGeo = new THREE.BoxGeometry(armWidth + 0.5, height + 0.5, armDepth + 0.5);
          const frontArmEdges = new THREE.EdgesGeometry(frontArmGeo);
          const frontArmLine = new THREE.LineSegments(frontArmEdges, highlightMat);
          frontArmLine.position.set(frame.x + armWidth / 2, height / 2, armDepth / 2);
          cornerGroup.add(frontArmLine);
          
          // Side arm outline
          const sideArmGeo = new THREE.BoxGeometry(armWidth + 0.5, height + 0.5, armDepth + 0.5);
          const sideArmEdges = new THREE.EdgesGeometry(sideArmGeo);
          const sideArmLine = new THREE.LineSegments(sideArmEdges, highlightMat);
          sideArmLine.position.set(frame.x + armWidth / 2, height / 2, -armDepth / 2);
          cornerGroup.add(sideArmLine);
        }
        
        // Hide corner frame if it's being dragged
        if (isDragging) {
          cornerGroup.visible = false;
        }
        
        frameGroup.add(cornerGroup);

        const frameInteriors = interiors.filter(i => i.frameId === frame.id);
        frameInteriors.forEach(interior => {
          const interiorMat = new THREE.MeshStandardMaterial({ 
            color: 0x8b7355,
            roughness: 0.8 
          });
          
          if (interior.kind === 'shelf') {
            // L-shaped shelf matching the corner frame geometry
            const shape = new THREE.Shape();
            // Front arm
            shape.moveTo(0, 0);
            shape.lineTo(armWidth, 0);
            shape.lineTo(armWidth, armDepth);
            shape.lineTo(0, armDepth);
            shape.lineTo(0, 0);
            
            const shelfGeo = new THREE.ExtrudeGeometry(shape, {
              depth: 2,
              bevelEnabled: false,
            });
            const shelfMeshFront = new THREE.Mesh(shelfGeo, interiorMat);
            shelfMeshFront.rotation.x = -Math.PI / 2;
            shelfMeshFront.position.set(frame.x, interior.y, 0);
            shelfMeshFront.castShadow = true;
            shelfMeshFront.receiveShadow = true;
            frameGroup.add(shelfMeshFront);
            
            // Side arm (avoiding overlap at corner)
            const shapeSide = new THREE.Shape();
            shapeSide.moveTo(0, 0);
            shapeSide.lineTo(armWidth, 0);
            shapeSide.lineTo(armWidth, armDepth);
            shapeSide.lineTo(0, armDepth);
            shapeSide.lineTo(0, 0);
            
            const shelfGeoSide = new THREE.ExtrudeGeometry(shapeSide, {
              depth: 2,
              bevelEnabled: false,
            });
            const shelfMeshSide = new THREE.Mesh(shelfGeoSide, interiorMat);
            shelfMeshSide.rotation.x = -Math.PI / 2;
            shelfMeshSide.position.set(frame.x, interior.y, -armDepth);
            shelfMeshSide.castShadow = true;
            shelfMeshSide.receiveShadow = true;
            frameGroup.add(shelfMeshSide);
          }
        });
      }
    });

    // Camera positioning - view from corner/left side like IKEA PAX planner
    // Skip camera adjustment during drag operations to prevent unwanted zoom
    if (sceneRef.current && sortedFrames.length > 0 && !dragStateRef.current.isDragging) {
      // Find the rightmost position to determine total width
      const maxX = Math.max(...sortedFrames.map(f => {
        return f.x + getFrameWidth(f);
      }));
      const totalWidth = maxX;
      
      const avgHeight = sortedFrames.reduce((sum, f) => sum + f.height, 0) / sortedFrames.length;
      
      // Position camera to view from left front corner
      const distance = Math.max(totalWidth * 0.7, avgHeight * 1.1, 250);
      const cameraHeight = avgHeight * 0.6;
      const cameraX = totalWidth * 0.35; // Slightly offset from left
      
      sceneRef.current.camera.position.set(
        cameraX,
        cameraHeight,
        distance
      );
      
      // Target the center-left area of the wardrobe
      sceneRef.current.controls.target.set(totalWidth * 0.4, avgHeight / 2, 0);
      sceneRef.current.controls.update();
    } else if (sceneRef.current && sortedFrames.length === 0 && !dragStateRef.current.isDragging) {
      // No frames - reset to default corner view
      sceneRef.current.camera.position.set(100, 100, 250);
      sceneRef.current.controls.target.set(50, 100, 0);
      sceneRef.current.controls.update();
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
