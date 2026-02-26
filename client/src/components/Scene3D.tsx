import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { Frame, InteriorItem, Door, Handle } from "@shared/schema";
import { CORNER_FRAME_WIDTH } from "@shared/schema";

interface Scene3DProps {
  frames: Frame[];
  interiors: InteriorItem[];
  doors: Door[];
  handles: Handle[];
  selectedFrameId?: string;
  onReorderFrames?: (frameIds: string[]) => void;
  onSelectFrame?: (frameId: string) => void;
}

// Helper function to get frame width for positioning
function getFrameWidth(frame: Frame): number {
  if (frame.type === 'regular') {
    return frame.width;
  } else {
    // Corner frames: only count the front-facing piece (53cm per IKEA spec)
    // The 100cm arm extends perpendicular (not horizontally)
    return CORNER_FRAME_WIDTH;
  }
}

export default function Scene3D({
  frames,
  interiors,
  doors,
  handles,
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
      
      if (frameId) {
        const frame = frames.find(f => f.id === frameId);
        if (frame) {
          // Set drag state BEFORE calling onSelectFrame to ensure useEffect sees the correct state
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
      'dark-gray': { outer: 0x3d3d3d, inner: 0x2e2e2e, roughness: 0.55 },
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
          } else if (interior.kind === 'basket') {
            const basketHeight = 20;
            const basketGeo = new THREE.BoxGeometry(frame.width - 5, basketHeight, frame.depth - 5);
            const basketMesh = new THREE.Mesh(basketGeo, interiorMat);
            basketMesh.position.set(frame.x + frame.width / 2, interior.y, 0);
            basketMesh.castShadow = true;
            basketMesh.receiveShadow = true;
            frameGroup.add(basketMesh);
          } else if (interior.kind === 'shoe-shelf') {
            const shoeShelfGeo = new THREE.BoxGeometry(frame.width - 5, 1.8, frame.depth - 5);
            const shoeShelfMesh = new THREE.Mesh(shoeShelfGeo, interiorMat);
            shoeShelfMesh.rotation.z = 0.26; // ~15° angle for shoe display
            shoeShelfMesh.position.set(frame.x + frame.width / 2, interior.y, 0);
            shoeShelfMesh.castShadow = true;
            shoeShelfMesh.receiveShadow = true;
            frameGroup.add(shoeShelfMesh);
          } else if (interior.kind === 'pull-out-tray') {
            const trayGeo = new THREE.BoxGeometry(frame.width - 5, 4, frame.depth - 5);
            const trayMesh = new THREE.Mesh(trayGeo, new THREE.MeshStandardMaterial({
              color: 0xf0ede8,
              roughness: 0.7,
              metalness: 0.05,
            }));
            trayMesh.position.set(frame.x + frame.width / 2, interior.y, 0);
            trayMesh.castShadow = true;
            trayMesh.receiveShadow = true;
            frameGroup.add(trayMesh);
          }
        });

        // Add doors
        const frameDoors = doors.filter(d => d.frameId === frame.id);
        frameDoors.forEach(door => {
          const doorColorMap: Record<string, number> = {
            white: 0xf8f8f8,
            beige: 0xf0e5d8,
            gray: 0xaaaaaa,
            black: 0x222222,
            'dark-gray': 0x3d3d3d,
          };
          const doorColor = doorColorMap[door.color] ?? 0xf8f8f8;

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
          } else if (door.style === 'frosted-glass') {
            doorMat = new THREE.MeshPhysicalMaterial({
              color: 0xdde8ee,
              transparent: true,
              opacity: 0.55,
              roughness: 0.4,
              metalness: 0.05,
              transmission: 0.4,
            });
          } else if (door.style === 'wood-effect') {
            doorMat = new THREE.MeshStandardMaterial({
              color: 0xa0724a,
              roughness: 0.85,
              metalness: 0.0,
            });
          } else {
            doorMat = new THREE.MeshStandardMaterial({
              color: doorColor,
              roughness: 0.6,
              metalness: 0.05
            });
          }
          
          const frameWidth = getFrameWidth(frame);

          if (door.type === 'sliding') {
            // Two panels, each half the frame width, with slight overlap offset
            const panelWidth = frameWidth / 2;
            const offsets = [-panelWidth / 4, panelWidth / 4];
            offsets.forEach(offsetX => {
              const panelGeo = new THREE.BoxGeometry(panelWidth, frame.height, 1.5);
              const panelMesh = new THREE.Mesh(panelGeo, doorMat);
              panelMesh.position.set(frame.x + frameWidth / 2 + offsetX, frame.height / 2, frame.depth / 2 + 1.5);
              panelMesh.castShadow = true;
              panelMesh.receiveShadow = true;
              frameGroup.add(panelMesh);
            });
          } else {
            // Hinged: single panel, respects door.panelWidth if set
            const panelWidth = door.panelWidth ?? frameWidth;
            const doorGeo = new THREE.BoxGeometry(panelWidth, frame.height, 1.5);
            const doorMesh = new THREE.Mesh(doorGeo, doorMat);
            doorMesh.position.set(frame.x + panelWidth / 2, frame.height / 2, frame.depth / 2 + 1.5);
            doorMesh.castShadow = true;
            doorMesh.receiveShadow = true;
            frameGroup.add(doorMesh);
          }

          // Render handle on this door (if one exists)
          const doorHandle = handles.find(h => h.doorId === door.id);
          if (doorHandle && doorHandle.type !== 'none') {
            const handleColorMap: Record<string, number> = {
              silver: 0xc0c0c0,
              black: 0x222222,
              brass: 0xb5a642,
              white: 0xf0f0f0,
            };
            const handleColor = handleColorMap[doorHandle.color] ?? 0xc0c0c0;
            const handleMat = new THREE.MeshStandardMaterial({
              color: handleColor,
              metalness: 0.7,
              roughness: 0.3,
            });

            // Door face Z position (front face of door panel)
            const doorFaceZ = frame.depth / 2 + 3.0;
            // Horizontal center of door
            const doorCenterX = door.type === 'sliding'
              ? frame.x + frameWidth / 2
              : frame.x + (door.panelWidth ?? frameWidth) / 2;
            const doorCenterY = frame.height / 2;

            let handleMesh: THREE.Mesh | null = null;
            if (doorHandle.type === 'bar-small') {
              const geo = new THREE.CylinderGeometry(0.8, 0.8, 9.6, 8);
              handleMesh = new THREE.Mesh(geo, handleMat);
              handleMesh.position.set(doorCenterX, doorCenterY, doorFaceZ);
            } else if (doorHandle.type === 'bar-large') {
              const geo = new THREE.CylinderGeometry(0.8, 0.8, 25.6, 8);
              handleMesh = new THREE.Mesh(geo, handleMat);
              handleMesh.position.set(doorCenterX, doorCenterY, doorFaceZ);
            } else if (doorHandle.type === 'knob-round') {
              const geo = new THREE.SphereGeometry(1.5, 8, 8);
              handleMesh = new THREE.Mesh(geo, handleMat);
              handleMesh.position.set(doorCenterX, doorCenterY, doorFaceZ);
            } else if (doorHandle.type === 'knob-square') {
              const geo = new THREE.BoxGeometry(2.5, 2.5, 2.5);
              handleMesh = new THREE.Mesh(geo, handleMat);
              handleMesh.position.set(doorCenterX, doorCenterY, doorFaceZ);
            }

            if (handleMesh) {
              handleMesh.castShadow = true;
              frameGroup.add(handleMesh);
            }
          }
        });

      } else {
        // L-shaped Corner frame - Simple two-frame L configuration
        const colorDefs: Record<string, { outer: number; inner: number; roughness: number }> = {
          white: { outer: 0xffffff, inner: 0xf5f5f5, roughness: 0.4 },
          beige: { outer: 0xe0d4b8, inner: 0xcec2a8, roughness: 0.5 },
          gray: { outer: 0xa6a6a6, inner: 0x989898, roughness: 0.5 },
          'dark-gray': { outer: 0x3d3d3d, inner: 0x2e2e2e, roughness: 0.55 },
        };
        const colorDef = colorDefs[frame.color] || colorDefs.white;
        
        const panelThickness = 1.8;
        const arm100Width = 100; // 100cm perpendicular arm
        const arm50Width = 53;   // 53cm front-facing arm (IKEA PAX spec)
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
        const arm100 = createRealisticFrame(arm100Width, height, depth, frame.color, 0, false, `${frame.id}-arm100`);
        
        const armRotationY = isRightCorner ? -Math.PI / 2 : Math.PI / 2;
        const armPosX = frame.x + (isRightCorner ? arm50Width + depth/2 : -depth/2);
        // createRealisticFrame builds from x=0 to x=width, center at x=width/2
        // After rotation, this center shifts: right (+50 in Z), left (-50 in Z)
        // Position so final center is at -depth/2 + 8 + 50
        const armPosZ = -depth/2 + 8 + (isRightCorner ? 0 : arm100Width);
        
        arm100.rotation.y = armRotationY;
        arm100.position.set(armPosX, 0, armPosZ);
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
        
        // Hide corner frame if it's being dragged
        if (dragStateRef.current.isDragging) {
          cornerGroup.visible = false;
        }
        
        frameGroup.add(cornerGroup);

        // Simple L-shaped shelves for the corner frame
        const frameInteriors = interiors.filter(i => i.frameId === frame.id);
        frameInteriors.forEach(interior => {
          const interiorMat = new THREE.MeshStandardMaterial({ 
            color: 0x8b7355,
            roughness: 0.8 
          });
          
          if (interior.kind === 'shelf') {
            const shelfThickness = 1.8;

            // 50cm frame shelf (front-facing)
            const shelf50Geo = new THREE.BoxGeometry(arm50Width - 5, shelfThickness, depth - 5);
            const shelf50Mesh = new THREE.Mesh(shelf50Geo, interiorMat);
            shelf50Mesh.position.set(frame.x + arm50Width/2, interior.y, 0);
            shelf50Mesh.castShadow = true;
            shelf50Mesh.receiveShadow = true;
            frameGroup.add(shelf50Mesh);

            // 100cm frame shelf (rotated)
            const shelf100Geo = new THREE.BoxGeometry(arm100Width - 5, shelfThickness, depth - 5);
            const shelf100Mesh = new THREE.Mesh(shelf100Geo, interiorMat);
            shelf100Mesh.rotation.y = isRightCorner ? -Math.PI / 2 : Math.PI / 2;
            const shelf100X = frame.x + (isRightCorner ? arm50Width + depth/2 : -depth/2);
            const shelf100Z = -depth/2 + 8 + arm100Width/2;
            shelf100Mesh.position.set(shelf100X, interior.y, shelf100Z);
            shelf100Mesh.castShadow = true;
            shelf100Mesh.receiveShadow = true;
            frameGroup.add(shelf100Mesh);
          } else if (interior.kind === 'basket') {
            const basketHeight = 20;
            // 50cm arm basket
            const basket50Geo = new THREE.BoxGeometry(arm50Width - 5, basketHeight, depth - 5);
            const basket50Mesh = new THREE.Mesh(basket50Geo, interiorMat);
            basket50Mesh.position.set(frame.x + arm50Width / 2, interior.y, 0);
            basket50Mesh.castShadow = true;
            basket50Mesh.receiveShadow = true;
            frameGroup.add(basket50Mesh);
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

  }, [frames, interiors, doors, handles, selectedFrameId]);

  return (
    <div 
      ref={containerRef} 
      className="w-full h-full bg-muted/20 rounded-lg"
      data-testid="scene-3d"
    />
  );
}
