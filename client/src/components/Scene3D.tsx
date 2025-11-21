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
  onUpdateFramePosition?: (frameId: string, x: number, y: number) => void;
}

// Helper function to get frame width for positioning
function getFrameWidth(frame: Frame): number {
  if (frame.type === 'regular') {
    return frame.width;
  } else {
    // Corner frames: only count the 50cm front-facing piece
    // The 100cm arm extends perpendicular (not horizontally)
    return 50;
  }
}

export default function Scene3D({ 
  frames, 
  interiors, 
  doors, 
  selectedFrameId,
  onReorderFrames,
  onSelectFrame,
  onUpdateFramePosition
}: Scene3DProps) {
  
  // Store onUpdateFramePosition in window for access in drag handlers
  useEffect(() => {
    (window as any).__onUpdateFramePosition = onUpdateFramePosition;
  }, [onUpdateFramePosition]);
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
    currentY: number;
    ghostMesh: THREE.Object3D | null;
    initialMouseScreenY: number;
    startY: number;
  }>({
    isDragging: false,
    draggedFrameId: null,
    draggedFrame: null,
    slots: [],
    currentSlotIndex: 0,
    currentY: 0,
    ghostMesh: null,
    initialMouseScreenY: 0,
    startY: 0,
  });
  
  // Separate ref to prevent camera updates during drag - persists across renders
  const skipCameraUpdateRef = useRef(false);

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

    // Add walls around the platform
    const wallMaterial = new THREE.MeshStandardMaterial({ 
      color: 0xd8d8d8,
      roughness: 0.6,
      metalness: 0.0
    });
    
    // X-axis wall (at z = 0, spanning along X from 0 to 3000)
    const xWallGeo = new THREE.BoxGeometry(3000, 300, 2);
    const xWall = new THREE.Mesh(xWallGeo, wallMaterial);
    xWall.position.set(1500, 150, 0);
    xWall.castShadow = true;
    xWall.receiveShadow = true;
    scene.add(xWall);
    
    // Y-axis wall (at x = 0, spanning along Z from 0 to 3000)
    const yWallGeo = new THREE.BoxGeometry(2, 300, 3000);
    const yWall = new THREE.Mesh(yWallGeo, wallMaterial);
    yWall.position.set(0, 150, 1500);
    yWall.castShadow = true;
    yWall.receiveShadow = true;
    scene.add(yWall);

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
    
    // 2D grid placement: track dragged frame's row and slot
    type DragState2D = {
      isDragging: boolean;
      draggedFrameId?: string;
      draggedFrame?: Frame;
      slots?: { index: number; x: number; midpoint: number }[];
      currentSlotIndex?: number;
      currentY?: number;
      ghostMesh?: THREE.Object3D | null;
    };
    
    const dragStateRef2D = { current: {} as DragState2D };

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
    const calculateSlots = (draggedFrameId: string, draggedFrameY: number = 0) => {
      const draggedFrame = frames.find(f => f.id === draggedFrameId);
      if (!draggedFrame) return [];
      
      // Get all frames except the dragged one on the SAME Y row, sorted by actual min X (accounting for left corner extension)
      const otherFrames = frames
        .filter(f => f.id !== draggedFrameId && f.y === draggedFrameY)
        .sort((a, b) => {
          const aMinX = a.type === 'corner' && (a as any).orientation === 'left' ? a.x - a.depth : a.x;
          const bMinX = b.type === 'corner' && (b as any).orientation === 'left' ? b.x - b.depth : b.x;
          return aMinX - bMinX;
        });
      
      // Calculate actual min and max X for each frame (accounting for left corner extension)
      const getFrameMinX = (frame: Frame) => {
        if (frame.type === 'corner' && (frame as any).orientation === 'left') {
          return frame.x - frame.depth;
        }
        return frame.x;
      };
      
      const getFrameMaxX = (frame: Frame) => {
        if (frame.type === 'corner' && (frame as any).orientation === 'left') {
          return frame.x + 50; // 50cm front piece only
        } else if (frame.type === 'corner' && (frame as any).orientation === 'right') {
          return frame.x + 50; // Right corner: 50cm front piece only
        }
        return frame.x + (frame as any).width;
      };
      
      // Build slots based on actual frame extents - ALWAYS START FROM 0
      const slots: { index: number; x: number; midpoint: number }[] = [];
      
      // Slot 0: Always start from 0 (leftmost position)
      slots.push({
        index: 0,
        x: 0,
        midpoint: 0
      });
      
      // Calculate slots between frames
      for (let i = 0; i < otherFrames.length; i++) {
        const frameMaxX = getFrameMaxX(otherFrames[i]);
        slots.push({
          index: i + 1,
          x: frameMaxX,
          midpoint: 0
        });
      }
      
      // Calculate midpoints for slot detection
      for (let i = 0; i < slots.length; i++) {
        if (i === slots.length - 1) {
          slots[i].midpoint = slots[i].x + 1000; // Far to the right
        } else {
          slots[i].midpoint = (slots[i].x + slots[i + 1].x) / 2;
        }
      }
      
      return slots;
    };

    const onMouseDown = (event: MouseEvent) => {
      if (event.button !== 0) return; // Only left mouse button
      
      getMousePosition(event);
      const frameId = findFrameUnderMouse();
      
      if (frameId) {
        const frame = frames.find(f => f.id === frameId);
        if (frame) {
          // Set drag state BEFORE calling onSelectFrame to ensure useEffect sees the correct state
          const slots = calculateSlots(frameId, frame.y);
          const currentIndex = frames.filter(f => f.id !== frameId && f.y === frame.y).filter(f => f.x < frame.x).length;
          
          dragStateRef.current = {
            isDragging: true,
            draggedFrameId: frameId,
            draggedFrame: frame,
            slots,
            currentSlotIndex: currentIndex,
            ghostMesh: null,
            initialMouseScreenY: event.clientY,
            startY: frame.y,
          };
          skipCameraUpdateRef.current = true; // Prevent camera updates during drag
          controls.enabled = false; // Disable orbit controls while dragging
          renderer.domElement.style.cursor = 'grabbing';
          
          // Now trigger selection which will cause re-render with drag state already set
          if (onSelectFrame) {
            onSelectFrame(frameId);
          }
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
        const draggedFrame = dragStateRef.current.draggedFrame;
        
        // Find nearest slot based on mouse X position using midpoints for better precision
        let nearestSlotIndex = 0;
        
        for (let i = 0; i < slots!.length; i++) {
          if (mouseX < slots![i].midpoint) {
            nearestSlotIndex = i;
            break;
          }
          if (i === slots!.length - 1) {
            nearestSlotIndex = slots!.length - 1;
          }
        }
        
        // Calculate Y position from VERTICAL mouse movement (screen coordinates)
        // Positive mouse movement down = move frame up in 3D space
        const screenYDelta = dragStateRef.current.initialMouseScreenY - event.clientY;
        const worldYDelta = (screenYDelta / renderer.domElement.clientHeight) * 500; // Scale screen movement to world space
        let candidateY = dragStateRef.current.startY + worldYDelta;
        
        // Snap Y to nearest frame row or create new row
        let nearestY = 0;
        if (draggedFrame && frames) {
          const otherFramesYValues = frames
            .filter(f => f.id !== draggedFrame.id)
            .map(f => f.y)
            .sort((a, b) => a - b);
          
          // Add ground row (y=0) as an option
          otherFramesYValues.unshift(0);
          
          // Find which row to snap to based on candidateY
          nearestY = 0;
          let minYDist = Math.abs(candidateY - 0);
          for (const existingY of otherFramesYValues) {
            const dist = Math.abs(candidateY - existingY);
            if (dist < minYDist) {
              minYDist = dist;
              nearestY = existingY;
            }
          }
          
          // If mouse is far from any row, create new row aligned to frame height
          if (minYDist > draggedFrame.height * 0.3) {
            nearestY = Math.max(0, Math.round(candidateY / draggedFrame.height) * draggedFrame.height);
          }
        }
        
        dragStateRef.current.currentY = nearestY
        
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
          ghostMesh.position.set(snappedX + frameWidth / 2, (dragStateRef.current.currentY || 0) + frameHeight / 2, 0);
          
          // Apply rotation based on Y position
          const rowIndex = Math.round((dragStateRef.current.currentY || 0) / frameHeight);
          if (rowIndex > 0) {
            ghostMesh.rotation.x = rowIndex * (Math.PI / 6); // 30 degrees per row
          }
          
          // Apply Y-axis rotation based on corner frame position
          const ghostFrameY = dragStateRef.current.currentY || 0;
          const framesOnGhostRow = frames.filter(f => f.y === ghostFrameY);
          const cornerOnGhostRow = framesOnGhostRow.find(f => f.type === 'corner');
          const ghostCornerOrientation = cornerOnGhostRow ? (cornerOnGhostRow as any).orientation : null;
          
          if (cornerOnGhostRow) {
            if (ghostCornerOrientation === 'left') {
              if (snappedX < cornerOnGhostRow.x) {
                ghostMesh.rotation.y = -Math.PI / 2; // Left of left corner
              } else if (snappedX > cornerOnGhostRow.x) {
                ghostMesh.rotation.y = Math.PI; // Right of left corner
              }
            } else if (ghostCornerOrientation === 'right') {
              if (snappedX < cornerOnGhostRow.x) {
                ghostMesh.rotation.y = Math.PI; // Left of right corner
              } else if (snappedX > cornerOnGhostRow.x) {
                ghostMesh.rotation.y = Math.PI / 2; // Right of right corner
              }
            }
          }
          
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
        
        // Update frame with new Y position if it changed
        if (onUpdateFramePosition && dragStateRef.current.draggedFrameId && dragStateRef.current.draggedFrame && dragStateRef.current.currentY !== dragStateRef.current.draggedFrame.y) {
          // Find final X position based on slot
          const finalSlotIndex = dragStateRef.current.currentSlotIndex;
          const otherFrames = frames
            .filter(f => f.id !== dragStateRef.current.draggedFrameId)
            .filter(f => f.y === dragStateRef.current.currentY)
            .sort((a, b) => a.x - b.x);
          
          let finalX = 0;
          for (let i = 0; i < finalSlotIndex && i < otherFrames.length; i++) {
            finalX += (otherFrames[i] as any).width;
          }
          
          (window as any).__onUpdateFramePosition?.(dragStateRef.current.draggedFrameId, finalX, dragStateRef.current.currentY);
        }
        
        dragStateRef.current.isDragging = false;
        dragStateRef.current.draggedFrameId = null;
        dragStateRef.current.draggedFrame = null;
        dragStateRef.current.ghostMesh = null;
        dragStateRef.current.currentY = 0;
        dragStateRef.current.initialMouseScreenY = 0;
        dragStateRef.current.startY = 0;
        skipCameraUpdateRef.current = false; // Allow camera updates again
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

      if (frame.type === 'regular') {
        // Create realistic hollow frame using the frame's X and Y positions
        const frameGroup3D = createRealisticFrame(
          frame.width,
          frame.height,
          frame.depth,
          frame.color,
          0, // Always create from x=0, positioning handled below
          isSelected,
          frame.id
        );
        
        // Position frame INSIDE walls with proper clearance
        // Walls thickness = 2, need significant offset so frames don't intersect
        const wallClearance = 5; // Extra offset to ensure frames are completely inside
        frameGroup3D.position.x = frame.x + frame.width / 2 + wallClearance;
        frameGroup3D.position.y = frame.y;
        frameGroup3D.position.z = frame.depth / 2 + wallClearance;
        
        // Rotate -180 degrees when adding on X-axis wall (for mirroring effect)
        frameGroup3D.rotation.y = Math.PI;
        
        // Rotate frame based on Y position so all frames face inward
        // Each row above ground rotates incrementally around X axis
        const rowIndex = Math.round(frame.y / frame.height);
        if (rowIndex > 0) {
          frameGroup3D.rotation.x = rowIndex * (Math.PI / 6); // 30 degrees per row
        }
        
        // Rotate frame based on corner frame position (Y-axis rotation)
        // Check if there's a corner frame on this row and position relative to it
        const framesOnThisRow = frames.filter(f => f.y === frame.y);
        const cornerOnThisRow = framesOnThisRow.find(f => f.type === 'corner');
        const cornerOrientation = cornerOnThisRow ? (cornerOnThisRow as any).orientation : null;
        
        if (cornerOnThisRow) {
          if (cornerOrientation === 'left') {
            // LEFT CORNER FRAME
            if (frame.x < cornerOnThisRow.x) {
              // Frame is LEFT of left corner: rotate -90 degrees
              frameGroup3D.rotation.y = -Math.PI / 2;
              frameGroup3D.position.x = cornerOnThisRow.x - cornerOnThisRow.depth - frame.depth / 2;
              frameGroup3D.position.z = 0;
            } else if (frame.x > cornerOnThisRow.x) {
              // Frame is RIGHT of left corner: rotate 180 degrees
              frameGroup3D.rotation.y = Math.PI;
              frameGroup3D.position.x = cornerOnThisRow.x + 50 + frame.width / 2;
              frameGroup3D.position.z = 0;
            }
          } else if (cornerOrientation === 'right') {
            // RIGHT CORNER FRAME
            if (frame.x < cornerOnThisRow.x) {
              // Frame is LEFT of right corner: rotate 180 degrees
              frameGroup3D.rotation.y = Math.PI;
              frameGroup3D.position.x = cornerOnThisRow.x - frame.width / 2;
              frameGroup3D.position.z = 0;
            } else if (frame.x > cornerOnThisRow.x) {
              // Frame is RIGHT of right corner: rotate +90 degrees
              frameGroup3D.rotation.y = Math.PI / 2;
              frameGroup3D.position.x = cornerOnThisRow.x + 50 + frame.depth / 2;
              frameGroup3D.position.z = 0;
            }
          }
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
            shelfMesh.position.set(frame.x + frame.width / 2, frame.y + interior.y, 0);
            shelfMesh.castShadow = true;
            shelfMesh.receiveShadow = true;
            frameGroup.add(shelfMesh);
          } else if (interior.kind === 'drawer') {
            const drawerGeo = new THREE.BoxGeometry(frame.width - 5, 30, frame.depth - 5);
            const drawerMesh = new THREE.Mesh(drawerGeo, interiorMat);
            drawerMesh.position.set(frame.x + frame.width / 2, frame.y + interior.y, 0);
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
            railMesh.position.set(frame.x + frame.width / 2, frame.y + interior.y, 0);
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
        // L-shaped Corner frame - Simple two-frame L configuration
        const colorDefs: Record<string, { outer: number; inner: number; roughness: number }> = {
          white: { outer: 0xffffff, inner: 0xf5f5f5, roughness: 0.4 },
          beige: { outer: 0xe0d4b8, inner: 0xcec2a8, roughness: 0.5 },
          gray: { outer: 0xa6a6a6, inner: 0x989898, roughness: 0.5 },
        };
        const colorDef = colorDefs[frame.color] || colorDefs.white;
        
        const panelThickness = 1.8;
        const arm100Width = 100; // 100cm arm
        const arm50Width = 50;   // 50cm arm
        const depth = frame.depth; // 35 or 58cm - same for both arms
        const height = frame.height; // 201cm or 236cm
        const isRightCorner = frame.orientation === 'right';
        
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
        
        // === 50cm FRAME with custom side panel depth ===
        const arm50Group = new THREE.Group();
        arm50Group.userData.frameId = frame.id;
        const sidePanelDepth = 35;
        
        // Top panel
        const topGeo = new THREE.BoxGeometry(arm50Width, panelThickness, depth);
        const topMesh = new THREE.Mesh(topGeo, outerMat);
        topMesh.position.set(frame.x + arm50Width/2, height - panelThickness/2, 0);
        topMesh.castShadow = true;
        topMesh.receiveShadow = true;
        arm50Group.add(topMesh);
        
        // Bottom panel
        const bottomGeo = new THREE.BoxGeometry(arm50Width, panelThickness, depth);
        const bottomMesh = new THREE.Mesh(bottomGeo, outerMat);
        bottomMesh.position.set(frame.x + arm50Width/2, panelThickness/2, 0);
        bottomMesh.castShadow = true;
        bottomMesh.receiveShadow = true;
        arm50Group.add(bottomMesh);
        
        // Panel positioning - shallow panels anchored to back edge
        const shallowZ = -depth/2 + sidePanelDepth/2;
        
        // Left panel - full depth or 35cm based on corner orientation
        const leftPanelDepth = isRightCorner ? depth : sidePanelDepth;
        const leftGeo = new THREE.BoxGeometry(panelThickness, height, leftPanelDepth);
        const leftMesh = new THREE.Mesh(leftGeo, outerMat);
        const leftPanelZ = (leftPanelDepth === depth) ? 0 : shallowZ;
        leftMesh.position.set(frame.x + panelThickness/2, height/2, leftPanelZ);
        leftMesh.castShadow = true;
        leftMesh.receiveShadow = true;
        arm50Group.add(leftMesh);
        
        // Right panel - full depth or 35cm based on corner orientation
        const rightPanelDepth = isRightCorner ? sidePanelDepth : depth;
        const rightGeo = new THREE.BoxGeometry(panelThickness, height, rightPanelDepth);
        const rightMesh = new THREE.Mesh(rightGeo, outerMat);
        const rightPanelZ = (rightPanelDepth === depth) ? 0 : shallowZ;
        rightMesh.position.set(frame.x + arm50Width - panelThickness/2, height/2, rightPanelZ);
        rightMesh.castShadow = true;
        rightMesh.receiveShadow = true;
        arm50Group.add(rightMesh);
        
        // Inner back panel for 50cm frame
        const innerBackGeo = new THREE.BoxGeometry(arm50Width - 2*panelThickness, height - 2*panelThickness, panelThickness);
        const innerBackMesh = new THREE.Mesh(innerBackGeo, innerMat);
        innerBackMesh.position.set(frame.x + arm50Width/2, height/2, -depth/2 + panelThickness/2);
        innerBackMesh.castShadow = true;
        innerBackMesh.receiveShadow = true;
        arm50Group.add(innerBackMesh);
        
        cornerGroup.add(arm50Group);
        
        // === 100cm FRAME rotated, perpendicular to 50cm ===
        const arm100 = createRealisticFrame(arm100Width, height, depth, frame.color, 0, false, frame.id);
        
        const armRotationY = isRightCorner ? -Math.PI / 2 : Math.PI / 2;
        const armPosX = frame.x + (isRightCorner ? arm50Width + depth/2 : -depth/2);
        // createRealisticFrame builds from x=0 to x=width, center at x=width/2
        // After rotation, this center shifts: right (+50 in Z), left (-50 in Z)
        // Position so final center is at -depth/2 + 8 + 50
        const armPosZ = -depth/2 + 8 + (isRightCorner ? 0 : arm100Width);
        
        arm100.rotation.y = armRotationY;
        arm100.position.set(armPosX, frame.y, armPosZ);
        cornerGroup.add(arm100);
        
        // Selection highlight for whole corner frame
        if (isSelected) {
          const highlightMat = new THREE.LineBasicMaterial({ color: 0x2563eb, linewidth: 3 });
          
          // Highlight for 50cm front-facing frame
          const highlight50Geo = new THREE.BoxGeometry(arm50Width + 1, height + 1, depth + 1);
          const highlight50Edges = new THREE.EdgesGeometry(highlight50Geo);
          const highlight50 = new THREE.LineSegments(highlight50Edges, highlightMat);
          highlight50.position.set(frame.x + arm50Width/2, height/2, 0);
          cornerGroup.add(highlight50);
          
          // Highlight for 100cm frame (rotated)
          const highlight100Geo = new THREE.BoxGeometry(depth + 1, height + 1, arm100Width + 1);
          const highlight100Edges = new THREE.EdgesGeometry(highlight100Geo);
          const highlight100 = new THREE.LineSegments(highlight100Edges, highlightMat);
          const highlight100X = frame.x + (isRightCorner ? arm50Width + depth/2 : -depth/2);
          const highlight100Z = -depth/2 + 8 + arm100Width/2;
          highlight100.position.set(highlight100X, height/2, highlight100Z);
          cornerGroup.add(highlight100);
        }
        
        frameGroup.add(cornerGroup);

        // L-shaped interiors for the corner frame
        const frameInteriors = interiors.filter(i => i.frameId === frame.id);
        frameInteriors.forEach(interior => {
          const interiorMat = new THREE.MeshStandardMaterial({ 
            color: 0x8b7355,
            roughness: 0.8 
          });
          
          const armType = interior.arm || '50cm';
          
          if (interior.kind === 'shelf') {
            const shelfThickness = 1.8;
            
            if (armType === '50cm') {
              // 50cm frame shelf (front-facing)
              const shelf50Geo = new THREE.BoxGeometry(arm50Width - 5, shelfThickness, depth - 5);
              const shelf50Mesh = new THREE.Mesh(shelf50Geo, interiorMat);
              shelf50Mesh.position.set(frame.x + arm50Width/2, interior.y, 0);
              shelf50Mesh.castShadow = true;
              shelf50Mesh.receiveShadow = true;
              frameGroup.add(shelf50Mesh);
            } else {
              // 100cm frame shelf (rotated)
              const shelf100Geo = new THREE.BoxGeometry(arm100Width - 5, shelfThickness, depth - 5);
              const shelf100Mesh = new THREE.Mesh(shelf100Geo, interiorMat);
              shelf100Mesh.rotation.y = isRightCorner ? -Math.PI / 2 : Math.PI / 2;
              const shelf100X = frame.x + (isRightCorner ? arm50Width + depth/2 : -depth/2);
              const shelf100Z = -depth/2 + 8 + (isRightCorner ? arm100Width/2 : arm100Width + arm100Width/2 - arm100Width/2);
              shelf100Mesh.position.set(shelf100X, interior.y, shelf100Z);
              shelf100Mesh.castShadow = true;
              shelf100Mesh.receiveShadow = true;
              frameGroup.add(shelf100Mesh);
            }
          } else if (interior.kind === 'drawer') {
            if (armType === '50cm') {
              const drawerGeo = new THREE.BoxGeometry(arm50Width - 5, 30, depth - 5);
              const drawerMesh = new THREE.Mesh(drawerGeo, interiorMat);
              drawerMesh.position.set(frame.x + arm50Width/2, interior.y, 0);
              drawerMesh.castShadow = true;
              drawerMesh.receiveShadow = true;
              frameGroup.add(drawerMesh);
            } else {
              const drawerGeo = new THREE.BoxGeometry(arm100Width - 5, 30, depth - 5);
              const drawerMesh = new THREE.Mesh(drawerGeo, interiorMat);
              drawerMesh.rotation.y = isRightCorner ? -Math.PI / 2 : Math.PI / 2;
              const drawerX = frame.x + (isRightCorner ? arm50Width + depth/2 : -depth/2);
              const drawerZ = -depth/2 + 8 + (isRightCorner ? arm100Width/2 : arm100Width + arm100Width/2 - arm100Width/2);
              drawerMesh.position.set(drawerX, interior.y, drawerZ);
              drawerMesh.castShadow = true;
              drawerMesh.receiveShadow = true;
              frameGroup.add(drawerMesh);
            }
          } else if (interior.kind === 'rail') {
            if (armType === '50cm') {
              const railGeo = new THREE.CylinderGeometry(1, 1, arm50Width - 10, 16);
              railGeo.rotateZ(Math.PI / 2);
              const railMesh = new THREE.Mesh(railGeo, interiorMat);
              railMesh.position.set(frame.x + arm50Width/2, interior.y, 0);
              railMesh.castShadow = true;
              railMesh.receiveShadow = true;
              frameGroup.add(railMesh);
            } else {
              const railGeo = new THREE.CylinderGeometry(1, 1, arm100Width - 10, 16);
              railGeo.rotateZ(Math.PI / 2);
              const railMesh = new THREE.Mesh(railGeo, interiorMat);
              railMesh.rotation.y = isRightCorner ? -Math.PI / 2 : Math.PI / 2;
              const railX = frame.x + (isRightCorner ? arm50Width + depth/2 : -depth/2);
              const railZ = -depth/2 + 8 + (isRightCorner ? arm100Width/2 : arm100Width + arm100Width/2 - arm100Width/2);
              railMesh.position.set(railX, interior.y, railZ);
              railMesh.castShadow = true;
              railMesh.receiveShadow = true;
              frameGroup.add(railMesh);
            }
          }
        });
      }
    });

    // Camera positioning - view from corner/left side like IKEA PAX planner
    // Skip camera adjustment during drag operations to prevent unwanted zoom
    // Check both the skip flag AND isDragging state for maximum safety
    if (!skipCameraUpdateRef.current && !dragStateRef.current.isDragging && sceneRef.current) {
      if (sortedFrames.length > 0) {
        // Calculate bounds accounting for left corner frames extending to negative X
        const minX = Math.min(...sortedFrames.map(f => {
          // Left corner frames: 100cm arm extends to the left from frame.x
          if (f.type === 'corner' && f.orientation === 'left') {
            return f.x - f.depth; // arm position: frame.x - depth/2, extends depth in X
          }
          return f.x;
        }));
        
        const maxX = Math.max(...sortedFrames.map(f => {
          return f.x + getFrameWidth(f);
        }));
        
        const totalWidth = maxX - minX;
        const centerX = (minX + maxX) / 2;
        
        const avgHeight = sortedFrames.reduce((sum, f) => sum + f.height, 0) / sortedFrames.length;
        
        // Position camera to view from left front corner
        const distance = Math.max(totalWidth * 0.7, avgHeight * 1.1, 250);
        const cameraHeight = avgHeight * 0.6;
        const cameraX = centerX - totalWidth * 0.15; // Slightly offset from center-left
        
        sceneRef.current.camera.position.set(
          cameraX,
          cameraHeight,
          distance
        );
        
        // Target the center area of the wardrobe
        sceneRef.current.controls.target.set(centerX, avgHeight / 2, 0);
        sceneRef.current.controls.update();
      } else {
        // No frames - reset to default corner view
        sceneRef.current.camera.position.set(100, 100, 250);
        sceneRef.current.controls.target.set(50, 100, 0);
        sceneRef.current.controls.update();
      }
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
