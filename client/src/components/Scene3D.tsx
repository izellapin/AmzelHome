import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { CSS2DRenderer, CSS2DObject } from "three/examples/jsm/renderers/CSS2DRenderer.js";
import type { Frame, CornerFrame, InteriorItem, Door, Handle } from "@shared/schema";
import { getFrameWidth } from "@shared/buildState";

// ── HTML label (CSS2DObject) — fixed pixel size at any camera distance ────────
function makeWidthLabel(text: string, isTotal = false): CSS2DObject {
  const div = document.createElement('div');
  div.textContent = text;
  div.style.cssText = [
    `background:${isTotal ? 'rgba(37,99,235,0.93)' : 'rgba(15,15,15,0.87)'}`,
    'color:#fff',
    `padding:${isTotal ? '5px 14px' : '4px 10px'}`,
    'border-radius:6px',
    `font:bold ${isTotal ? '14px' : '13px'} system-ui,sans-serif`,
    'white-space:nowrap',
    'pointer-events:none',
    'user-select:none',
    `border:1px solid ${isTotal ? 'rgba(147,197,253,0.45)' : 'rgba(255,255,255,0.18)'}`,
    'box-shadow:0 2px 6px rgba(0,0,0,0.45)',
    'letter-spacing:0.3px',
  ].join(';');
  return new CSS2DObject(div);
}

interface Scene3DProps {
  frames: Frame[];
  interiors: InteriorItem[];
  doors: Door[];
  handles: Handle[];
  selectedFrameId?: string;
  onReorderFrames?: (frameIds: string[]) => void;
  onSelectFrame?: (frameId: string) => void;
  roomWidth?: number;   // cm
  roomDepth?: number;   // cm
  roomHeight?: number;  // cm
  globalDepth?: number; // cm — wardrobe frame depth, used to flush back wall against frames
  onMoveFrameWall?: (frameId: string, wall: 'front' | 'left-side' | 'right-side') => void;
}

export default function Scene3D({
  frames,
  interiors,
  doors,
  handles,
  selectedFrameId,
  onReorderFrames,
  onSelectFrame,
  roomWidth = 400,
  roomDepth = 350,
  roomHeight = 270,
  globalDepth = 58,
  onMoveFrameWall,
}: Scene3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    css2dRenderer: CSS2DRenderer;
    frameGroup: THREE.Group;
    roomGroup: THREE.Group;
    controls: OrbitControls;
  } | null>(null);

  const dragStateRef = useRef<{
    isDragging: boolean;
    draggedFrameId: string | null;
    draggedFrame: Frame | null;
    dragWall: 'front' | 'left-side' | 'right-side';
    targetWall: 'front' | 'left-side' | 'right-side';
    slots: { index: number; position: number; midpoint: number }[];
    currentSlotIndex: number;
    ghostMesh: THREE.Object3D | null;
  }>({
    isDragging: false,
    draggedFrameId: null,
    draggedFrame: null,
    dragWall: 'front',
    targetWall: 'front',
    slots: [],
    currentSlotIndex: 0,
    ghostMesh: null,
  });

  // Pending drag: set on mousedown, promoted to full drag after mouse moves >4px
  const pendingDragRef = useRef<{
    frameId: string;
    frame: Frame;
    wall: 'front' | 'left-side' | 'right-side';
    startX: number;
    startY: number;
  } | null>(null);

  // Prevent camera repositioning during drag - persists across renders
  const skipCameraUpdateRef = useRef(false);

  // Track the structural key so reorders (same count + width) don't move the camera
  const prevCameraKeyRef = useRef<string>('');

  // Always-current refs so the setup effect ([] deps) reads fresh values
  const framesRef = useRef(frames);
  const onSelectFrameRef = useRef(onSelectFrame);
  const onReorderFramesRef = useRef(onReorderFrames);
  const onMoveFrameWallRef = useRef(onMoveFrameWall);
  // Tracks LEFT_X and RIGHT_X for drag wall-zone detection (written by room effect, read by mouse handlers)
  const roomDimsRef = useRef({ leftX: -50, rightX: 350 });
  framesRef.current = frames;
  onSelectFrameRef.current = onSelectFrame;
  onReorderFramesRef.current = onReorderFrames;
  onMoveFrameWallRef.current = onMoveFrameWall;

  // ─── Scene setup (runs once) ───────────────────────────────────────────────
  useEffect(() => {
    if (!containerRef.current) return;

    const width = containerRef.current.clientWidth;
    const height = containerRef.current.clientHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xede9e2);

    const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 5000);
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

    // CSS2DRenderer — renders HTML labels at fixed pixel size regardless of camera distance
    const css2dRenderer = new CSS2DRenderer();
    css2dRenderer.setSize(width, height);
    css2dRenderer.domElement.style.position = 'absolute';
    css2dRenderer.domElement.style.top = '0';
    css2dRenderer.domElement.style.left = '0';
    css2dRenderer.domElement.style.pointerEvents = 'none';
    containerRef.current.appendChild(css2dRenderer.domElement);

    // Professional lighting setup
    const hemisphereLight = new THREE.HemisphereLight(0xffffff, 0x444444, 0.5);
    scene.add(hemisphereLight);

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.3);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1.5);
    dirLight.position.set(150, 300, 200);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    dirLight.shadow.camera.near = 0.5;
    dirLight.shadow.camera.far = 1000;
    dirLight.shadow.camera.left = -400;
    dirLight.shadow.camera.right = 800;
    dirLight.shadow.camera.top = 400;
    dirLight.shadow.camera.bottom = -100;
    dirLight.shadow.bias = -0.0001;
    scene.add(dirLight);

    const fillLight = new THREE.DirectionalLight(0xffffff, 0.4);
    fillLight.position.set(-100, 200, -100);
    scene.add(fillLight);

    // Room geometry is built reactively in the [roomWidth, roomDepth, roomHeight] effect below
    const roomGroup = new THREE.Group();
    scene.add(roomGroup);

    const frameGroup = new THREE.Group();
    scene.add(frameGroup);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.minDistance = 50;
    controls.maxDistance = 2000;
    controls.maxPolarAngle = Math.PI / 2;
    controls.target.set(0, 100, 0);
    controls.update();

    sceneRef.current = { scene, camera, renderer, css2dRenderer, frameGroup, roomGroup, controls };

    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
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
          if (obj.userData.frameId) return obj.userData.frameId;
          obj = obj.parent;
        }
      }
      return null;
    };

    // Front-wall slot calculation (uses X axis)
    const calculateSlots = (draggedFrameId: string) => {
      const currentFrames = framesRef.current;
      const draggedFrame = currentFrames.find(f => f.id === draggedFrameId);
      if (!draggedFrame) return [];

      const otherRegularFrames = currentFrames
        .filter(f => f.id !== draggedFrameId && f.type !== 'corner' && f.wall !== 'right-side' && f.wall !== 'left-side')
        .sort((a, b) => a.x - b.x);

      const leftCorner = currentFrames.find(f => f.type === 'corner' && (f as CornerFrame).orientation === 'left' && f.id !== draggedFrameId);
      let x = leftCorner ? getFrameWidth(leftCorner) : 0;

      const slots: { index: number; position: number; midpoint: number }[] = [];
      for (let i = 0; i <= otherRegularFrames.length; i++) {
        slots.push({ index: i, position: x, midpoint: 0 });
        if (i < otherRegularFrames.length) x += getFrameWidth(otherRegularFrames[i]);
      }
      for (let i = 0; i < slots.length; i++) {
        slots[i].midpoint = i === slots.length - 1
          ? slots[i].position + 1000
          : (slots[i].position + slots[i + 1].position) / 2;
      }
      return slots;
    };

    // Side-wall slot calculation (uses Z axis — armEndZ + cumulative frame widths)
    const calculateSlotsForSideWall = (draggedFrameId: string, wall: 'left-side' | 'right-side') => {
      const currentFrames = framesRef.current;
      const cornerOrientation = wall === 'right-side' ? 'right' : 'left';
      const cornerFrame = currentFrames.find(f => f.type === 'corner' && (f as CornerFrame).orientation === cornerOrientation);
      if (!cornerFrame) return [];

      const armEndZ = -cornerFrame.depth / 2 + 8 + 100;
      const otherSideFrames = currentFrames
        .filter(f => f.wall === wall && f.id !== draggedFrameId && f.type === 'regular')
        .sort((a, b) => a.x - b.x);

      let z = armEndZ;
      const slots: { index: number; position: number; midpoint: number }[] = [];
      for (let i = 0; i <= otherSideFrames.length; i++) {
        slots.push({ index: i, position: z, midpoint: 0 });
        if (i < otherSideFrames.length) z += getFrameWidth(otherSideFrames[i]);
      }
      for (let i = 0; i < slots.length; i++) {
        slots[i].midpoint = i === slots.length - 1
          ? slots[i].position + 1000
          : (slots[i].position + slots[i + 1].position) / 2;
      }
      return slots;
    };

    const onMouseDown = (event: MouseEvent) => {
      if (event.button !== 0) return;
      getMousePosition(event);
      const frameId = findFrameUnderMouse();

      if (frameId) {
        const frame = framesRef.current.find(f => f.id === frameId);
        if (frame) {
          // Always select immediately on click
          if (onSelectFrameRef.current) onSelectFrameRef.current(frameId);

          // Corner frames: select only, no drag
          if (frame.type === 'corner') return;

          const wall: 'front' | 'left-side' | 'right-side' =
            frame.wall === 'left-side' ? 'left-side' :
            frame.wall === 'right-side' ? 'right-side' : 'front';

          // Store pending drag — only promoted after mouse moves >4px
          pendingDragRef.current = {
            frameId,
            frame,
            wall,
            startX: event.clientX,
            startY: event.clientY,
          };
        }
      }
    };

    const onMouseMove = (event: MouseEvent) => {
      getMousePosition(event);

      // Promote pending drag to actual drag once threshold crossed
      if (pendingDragRef.current && !dragStateRef.current.isDragging) {
        const dx = event.clientX - pendingDragRef.current.startX;
        const dy = event.clientY - pendingDragRef.current.startY;
        if (Math.sqrt(dx * dx + dy * dy) > 4) {
          const { frameId, frame, wall } = pendingDragRef.current;
          const slots = wall === 'front'
            ? calculateSlots(frameId)
            : calculateSlotsForSideWall(frameId, wall);
          const currentIndex = wall === 'front'
            ? framesRef.current
                .filter(f => f.id !== frameId && f.type !== 'corner' && f.wall !== 'right-side' && f.wall !== 'left-side')
                .filter(f => f.x < frame.x).length
            : framesRef.current
                .filter(f => f.wall === wall && f.id !== frameId && f.type === 'regular')
                .filter(f => f.x < frame.x).length;

          dragStateRef.current = {
            isDragging: true,
            draggedFrameId: frameId,
            draggedFrame: frame,
            dragWall: wall,
            targetWall: wall,
            slots,
            currentSlotIndex: currentIndex,
            ghostMesh: null,
          };
          skipCameraUpdateRef.current = true;
          controls.enabled = false;
          renderer.domElement.style.cursor = 'grabbing';
        }
      }

      if (dragStateRef.current.isDragging && dragStateRef.current.draggedFrameId && dragStateRef.current.draggedFrame) {
        raycaster.setFromCamera(mouse, camera);
        raycaster.ray.intersectPlane(plane, planeIntersectPoint);

        // ── Wall-zone detection: switch target wall based on mouse world-X ──────
        const { leftX, rightX } = roomDimsRef.current;
        const mouseX = planeIntersectPoint.x;
        const currentFrames = framesRef.current;
        const hasLeftCorner  = currentFrames.some(f => f.type === 'corner' && (f as CornerFrame).orientation === 'left');
        const hasRightCorner = currentFrames.some(f => f.type === 'corner' && (f as CornerFrame).orientation === 'right');

        let newTargetWall: 'front' | 'left-side' | 'right-side' = 'front';
        if (hasLeftCorner  && mouseX < leftX  + 120) newTargetWall = 'left-side';
        else if (hasRightCorner && mouseX > rightX - 120) newTargetWall = 'right-side';

        const wallChanged = newTargetWall !== dragStateRef.current.targetWall;
        if (wallChanged) {
          dragStateRef.current.targetWall = newTargetWall;
          dragStateRef.current.slots = newTargetWall === 'front'
            ? calculateSlots(dragStateRef.current.draggedFrameId!)
            : calculateSlotsForSideWall(dragStateRef.current.draggedFrameId!, newTargetWall);
          dragStateRef.current.currentSlotIndex = 0;
        }

        const targetWall = dragStateRef.current.targetWall;
        const mouseCoord  = targetWall === 'front' ? planeIntersectPoint.x : planeIntersectPoint.z;
        const slots = dragStateRef.current.slots;
        if (slots.length === 0) return;

        let nearestSlotIndex = 0;
        for (let i = 0; i < slots.length; i++) {
          if (mouseCoord < slots[i].midpoint) { nearestSlotIndex = i; break; }
          if (i === slots.length - 1) nearestSlotIndex = slots.length - 1;
        }

        if (nearestSlotIndex !== dragStateRef.current.currentSlotIndex || !dragStateRef.current.ghostMesh || wallChanged) {
          dragStateRef.current.currentSlotIndex = nearestSlotIndex;

          if (dragStateRef.current.ghostMesh && frameGroup.children.includes(dragStateRef.current.ghostMesh)) {
            frameGroup.remove(dragStateRef.current.ghostMesh);
          }

          const frame = dragStateRef.current.draggedFrame!;
          const snappedPosition = slots[nearestSlotIndex].position;
          const frameWidth = getFrameWidth(frame);

          const ghostMaterial = new THREE.MeshBasicMaterial({ color: 0x4ade80, transparent: true, opacity: 0.3 });
          const ghostGeo = new THREE.BoxGeometry(frameWidth, frame.height, frame.depth);
          const ghostMesh = new THREE.Mesh(ghostGeo, ghostMaterial);

          if (targetWall === 'front') {
            ghostMesh.position.set(snappedPosition + frameWidth / 2, frame.height / 2, 0);
          } else {
            const cornerOrientation = targetWall === 'right-side' ? 'right' : 'left';
            const cornerFrame = currentFrames.find(f => f.type === 'corner' && (f as CornerFrame).orientation === cornerOrientation) as CornerFrame | undefined;
            if (cornerFrame) {
              const armPosX = targetWall === 'right-side'
                ? cornerFrame.x + 53 + cornerFrame.depth / 2
                : cornerFrame.x - cornerFrame.depth / 2;
              ghostMesh.rotation.y = targetWall === 'right-side' ? -Math.PI / 2 : Math.PI / 2;
              ghostMesh.position.set(armPosX, frame.height / 2, snappedPosition + frameWidth / 2);
            }
          }

          ghostMesh.add(new THREE.LineSegments(
            new THREE.EdgesGeometry(ghostGeo),
            new THREE.LineBasicMaterial({ color: 0x22c55e, linewidth: 2 })
          ));
          frameGroup.add(ghostMesh);
          dragStateRef.current.ghostMesh = ghostMesh;
        }
      } else if (!pendingDragRef.current) {
        // Hover cursor — only when not in a pending drag
        const frameId = findFrameUnderMouse();
        if (frameId) {
          const hovered = framesRef.current.find(f => f.id === frameId);
          const isDraggable = hovered?.type !== 'corner';
          renderer.domElement.style.cursor = isDraggable ? 'grab' : 'pointer';
        } else {
          renderer.domElement.style.cursor = 'default';
        }
      }
    };

    const onMouseUp = () => {
      pendingDragRef.current = null;

      if (dragStateRef.current.isDragging && dragStateRef.current.draggedFrameId) {
        if (dragStateRef.current.ghostMesh && frameGroup.children.includes(dragStateRef.current.ghostMesh)) {
          frameGroup.remove(dragStateRef.current.ghostMesh);
        }

        const finalSlotIndex = dragStateRef.current.currentSlotIndex;
        const draggedId      = dragStateRef.current.draggedFrameId!;
        const sourceWall     = dragStateRef.current.dragWall;
        const targetWall     = dragStateRef.current.targetWall;
        const currentFrames  = framesRef.current;

        if (targetWall !== sourceWall) {
          // ── Cross-wall move: delegate to PaxConfigurator ──────────────────────
          if (onMoveFrameWallRef.current) onMoveFrameWallRef.current(draggedId, targetWall);
        } else {
          // ── Same-wall reorder (existing logic) ────────────────────────────────
          const newFrameOrder: string[] = [];

          if (targetWall === 'front') {
            const leftCorner  = currentFrames.find(f => f.type === 'corner' && (f as CornerFrame).orientation === 'left'  && f.id !== draggedId);
            const rightCorner = currentFrames.find(f => f.type === 'corner' && (f as CornerFrame).orientation === 'right' && f.id !== draggedId);
            const otherRegular = currentFrames
              .filter(f => f.id !== draggedId && f.type !== 'corner' && f.wall !== 'right-side' && f.wall !== 'left-side')
              .sort((a, b) => a.x - b.x);
            const sideWallFrames = currentFrames.filter(f => f.wall === 'right-side' || f.wall === 'left-side');

            if (leftCorner) newFrameOrder.push(leftCorner.id);
            for (let i = 0; i <= otherRegular.length; i++) {
              if (i === finalSlotIndex) newFrameOrder.push(draggedId);
              if (i < otherRegular.length) newFrameOrder.push(otherRegular[i].id);
            }
            if (rightCorner) newFrameOrder.push(rightCorner.id);
            sideWallFrames.forEach(f => newFrameOrder.push(f.id));
          } else {
            const frontFrames = currentFrames.filter(f => f.wall !== 'left-side' && f.wall !== 'right-side');
            const otherWall   = targetWall === 'right-side' ? 'left-side' : 'right-side';
            const otherWallFrames = currentFrames.filter(f => f.wall === otherWall);
            const sameWallOther   = currentFrames
              .filter(f => f.wall === targetWall && f.id !== draggedId && f.type === 'regular')
              .sort((a, b) => a.x - b.x);

            frontFrames.forEach(f => newFrameOrder.push(f.id));
            for (let i = 0; i <= sameWallOther.length; i++) {
              if (i === finalSlotIndex) newFrameOrder.push(draggedId);
              if (i < sameWallOther.length) newFrameOrder.push(sameWallOther[i].id);
            }
            otherWallFrames.forEach(f => newFrameOrder.push(f.id));
          }

          if (onReorderFramesRef.current) onReorderFramesRef.current(newFrameOrder);
        }

        dragStateRef.current.isDragging       = false;
        dragStateRef.current.draggedFrameId   = null;
        dragStateRef.current.draggedFrame     = null;
        dragStateRef.current.ghostMesh        = null;
        dragStateRef.current.targetWall       = 'front';
        skipCameraUpdateRef.current           = false;
        controls.enabled                      = true;
      }

      renderer.domElement.style.cursor = 'default';
    };

    renderer.domElement.addEventListener('mousedown', onMouseDown);
    renderer.domElement.addEventListener('mousemove', onMouseMove);
    renderer.domElement.addEventListener('mouseup', onMouseUp);
    renderer.domElement.addEventListener('mouseleave', onMouseUp);

    const animate = () => {
      requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
      css2dRenderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      if (!containerRef.current) return;
      const w = containerRef.current.clientWidth;
      const h = containerRef.current.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      css2dRenderer.setSize(w, h);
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
      if (containerRef.current && css2dRenderer.domElement) {
        containerRef.current.removeChild(css2dRenderer.domElement);
      }
      renderer.dispose();
    };
  }, []); // runs once — reads frames/callbacks via refs

  // ─── Room geometry — rebuilds whenever room dimensions change ─────────────────
  useEffect(() => {
    if (!sceneRef.current) return;
    const { roomGroup } = sceneRef.current;

    // Dispose and clear previous room meshes
    while (roomGroup.children.length > 0) {
      const child = roomGroup.children[0];
      if ((child as THREE.Mesh).isMesh) {
        ((child as THREE.Mesh).geometry).dispose();
      }
      roomGroup.remove(child);
    }

    // Back wall sits 5 cm behind the wardrobe's back face (back face = −depth/2)
    const BACK_Z = -(globalDepth / 2 + 5);
    // Position the left wall so it aligns with the back face of the left corner arm.
    // The arm's back panel sits at world x = -(leftCorner.depth). Add a 5 cm gap so it
    // looks flush rather than clipping through the wall.
    const leftCorner = frames.find(
      f => f.type === 'corner' && (f as CornerFrame).orientation === 'left'
    );
    const LEFT_X = leftCorner ? -(leftCorner.depth + 5) : -50;
    const roomRight = LEFT_X + roomWidth + 100; // 100 cm margin on the right
    const centerX = (LEFT_X + roomRight) / 2;
    const centerZ = BACK_Z + roomDepth / 2;

    const wallMat = new THREE.MeshBasicMaterial({ color: 0xedeae3 });
    const floorMat = new THREE.MeshStandardMaterial({ color: 0xc8ab88, roughness: 0.88, metalness: 0.0 });
    const baseboardMat = new THREE.MeshStandardMaterial({ color: 0xd8d3ca, roughness: 0.8, metalness: 0.0 });

    // Floor
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(roomWidth + 100, roomDepth), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(centerX, 0, centerZ);
    floor.receiveShadow = true;
    roomGroup.add(floor);

    // Back wall
    const backWall = new THREE.Mesh(new THREE.PlaneGeometry(roomWidth + 100, roomHeight), wallMat);
    backWall.position.set(centerX, roomHeight / 2, BACK_Z);
    backWall.receiveShadow = true;
    roomGroup.add(backWall);

    // Left side wall
    const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(roomDepth, roomHeight), wallMat.clone());
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.set(LEFT_X, roomHeight / 2, centerZ);
    leftWall.receiveShadow = true;
    roomGroup.add(leftWall);

    // Right side wall
    const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(roomDepth, roomHeight), wallMat.clone());
    rightWall.rotation.y = -Math.PI / 2;
    rightWall.position.set(roomRight, roomHeight / 2, centerZ);
    rightWall.receiveShadow = true;
    roomGroup.add(rightWall);

    const roomW = roomWidth + 100;

    // ── Baseboards (bottom, 8 cm tall × 2 cm deep) ──────────────────────────
    // Back wall
    const bbBack = new THREE.Mesh(new THREE.BoxGeometry(roomW, 8, 2), baseboardMat);
    bbBack.position.set(centerX, 4, BACK_Z + 1);
    bbBack.receiveShadow = true;
    roomGroup.add(bbBack);

    // Left wall
    const bbLeft = new THREE.Mesh(new THREE.BoxGeometry(roomDepth, 8, 2), baseboardMat);
    bbLeft.rotation.y = Math.PI / 2;
    bbLeft.position.set(LEFT_X + 1, 4, centerZ);
    bbLeft.receiveShadow = true;
    roomGroup.add(bbLeft);

    // Right wall
    const bbRight = new THREE.Mesh(new THREE.BoxGeometry(roomDepth, 8, 2), baseboardMat);
    bbRight.rotation.y = -Math.PI / 2;
    bbRight.position.set(roomRight - 1, 4, centerZ);
    bbRight.receiveShadow = true;
    roomGroup.add(bbRight);


    // Expose wall X positions for drag-zone detection in mouse handlers
    roomDimsRef.current = { leftX: LEFT_X, rightX: roomRight };
  }, [roomWidth, roomDepth, roomHeight, globalDepth, frames]);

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
    group.userData.frameId = frameId;

    const colorDefs: Record<string, { outer: number; inner: number; roughness: number }> = {
      white: { outer: 0xffffff, inner: 0xf5f5f5, roughness: 0.4 },
      beige: { outer: 0xe0d4b8, inner: 0xcec2a8, roughness: 0.5 },
      gray: { outer: 0xa6a6a6, inner: 0x989898, roughness: 0.5 },
      'dark-gray': { outer: 0x3d3d3d, inner: 0x2e2e2e, roughness: 0.55 },
    };

    const colorDef = colorDefs[color] || colorDefs.white;

    const outerMat = new THREE.MeshStandardMaterial({ color: colorDef.outer, roughness: colorDef.roughness, metalness: 0.05 });
    const innerMat = new THREE.MeshStandardMaterial({ color: colorDef.inner, roughness: colorDef.roughness, metalness: 0.05 });

    const leftPanel = new THREE.Mesh(
      new THREE.BoxGeometry(panelThickness, height, depth),
      [outerMat, outerMat, outerMat, outerMat, outerMat, innerMat]
    );
    leftPanel.position.set(x + panelThickness / 2, height / 2, 0);
    leftPanel.castShadow = true; leftPanel.receiveShadow = true;
    group.add(leftPanel);

    const rightPanel = new THREE.Mesh(
      new THREE.BoxGeometry(panelThickness, height, depth),
      [outerMat, outerMat, outerMat, outerMat, innerMat, outerMat]
    );
    rightPanel.position.set(x + width - panelThickness / 2, height / 2, 0);
    rightPanel.castShadow = true; rightPanel.receiveShadow = true;
    group.add(rightPanel);

    const topPanel = new THREE.Mesh(
      new THREE.BoxGeometry(width - 2 * panelThickness, panelThickness, depth),
      [outerMat, outerMat, outerMat, innerMat, outerMat, outerMat]
    );
    topPanel.position.set(x + width / 2, height - panelThickness / 2, 0);
    topPanel.castShadow = true; topPanel.receiveShadow = true;
    group.add(topPanel);

    const bottomPanel = new THREE.Mesh(
      new THREE.BoxGeometry(width - 2 * panelThickness, panelThickness, depth),
      [outerMat, outerMat, outerMat, outerMat, outerMat, outerMat]
    );
    bottomPanel.position.set(x + width / 2, panelThickness / 2, 0);
    bottomPanel.castShadow = true; bottomPanel.receiveShadow = true;
    group.add(bottomPanel);

    const backPanel = new THREE.Mesh(
      new THREE.BoxGeometry(width - 2 * panelThickness, height - 2 * panelThickness, panelThickness),
      innerMat
    );
    backPanel.position.set(x + width / 2, height / 2, -depth / 2 + panelThickness / 2);
    backPanel.castShadow = true; backPanel.receiveShadow = true;
    group.add(backPanel);

    const addEdges = (mesh: THREE.Mesh, color: number = 0x666666) => {
      const edges = new THREE.EdgesGeometry(mesh.geometry);
      const line = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color, opacity: 0.3, transparent: true }));
      mesh.add(line);
    };
    addEdges(leftPanel); addEdges(rightPanel); addEdges(topPanel); addEdges(bottomPanel); addEdges(backPanel, 0x555555);

    if (isSelected) {
      const highlightGeo = new THREE.BoxGeometry(width + 0.5, height + 0.5, depth + 0.5);
      const highlightEdges = new THREE.EdgesGeometry(highlightGeo);
      const highlightLine = new THREE.LineSegments(highlightEdges, new THREE.LineBasicMaterial({ color: 0x2563eb, linewidth: 2 }));
      highlightLine.position.set(x + width / 2, height / 2, 0);
      group.add(highlightLine);
    }

    return group;
  };

  // ─── Frame rendering (re-runs when frames / selection / interiors / doors / handles change) ──
  useEffect(() => {
    if (!sceneRef.current) return;

    const { frameGroup } = sceneRef.current;
    while (frameGroup.children.length > 0) {
      frameGroup.remove(frameGroup.children[0]);
    }

    const frontFrames = frames.filter(f => f.wall !== 'left-side' && f.wall !== 'right-side').sort((a, b) => a.x - b.x);
    const rightSideFrames = frames.filter(f => f.wall === 'right-side').sort((a, b) => a.x - b.x);
    const leftSideFrames = frames.filter(f => f.wall === 'left-side').sort((a, b) => a.x - b.x);
    const sortedFrames = [...frontFrames, ...rightSideFrames, ...leftSideFrames];

    const rightCornerFrame = frontFrames.find(
      f => f.type === 'corner' && (f as CornerFrame).orientation === 'right'
    ) as CornerFrame | undefined;
    const leftCornerFrame = frontFrames.find(
      f => f.type === 'corner' && (f as CornerFrame).orientation === 'left'
    ) as CornerFrame | undefined;

    sortedFrames.forEach((frame) => {
      const isSelected = selectedFrameId === frame.id;

      if (frame.wall === 'right-side' && frame.type === 'regular') {
        if (!rightCornerFrame) return;
        const arm50Width = 53;
        const cornerDepth = rightCornerFrame.depth;
        const armPosX = rightCornerFrame.x + arm50Width + cornerDepth / 2;
        const armEndZ = -cornerDepth / 2 + 8 + 100;
        const frameGroup3D = createRealisticFrame(frame.width, frame.height, frame.depth, frame.color, 0, isSelected, frame.id);
        frameGroup3D.rotation.y = -Math.PI / 2;
        frameGroup3D.position.set(armPosX, 0, armEndZ + frame.x);
        frameGroup.add(frameGroup3D);
        return;
      }

      if (frame.wall === 'left-side' && frame.type === 'regular') {
        if (!leftCornerFrame) return;
        const cornerDepth = leftCornerFrame.depth;
        const armPosX = leftCornerFrame.x - cornerDepth / 2;
        const armEndZ = -cornerDepth / 2 + 8 + 100;
        const frameGroup3D = createRealisticFrame(frame.width, frame.height, frame.depth, frame.color, 0, isSelected, frame.id);
        // rotation.y = +PI/2 matches the left corner arm — open face points toward +X (wardrobe interior).
        // With this rotation local +X maps to world -Z, so offset by +frame.width to keep the frame
        // spanning from armEndZ+frame.x to armEndZ+frame.x+frame.width (same physical zone as right side).
        frameGroup3D.rotation.y = Math.PI / 2;
        frameGroup3D.position.set(armPosX, 0, armEndZ + frame.x + frame.width);
        frameGroup.add(frameGroup3D);
        return;
      }

      if (frame.type === 'regular') {
        const frameGroup3D = createRealisticFrame(frame.width, frame.height, frame.depth, frame.color, frame.x, isSelected, frame.id);
        frameGroup.add(frameGroup3D);

        // Interiors
        const frameInteriors = interiors.filter(i => i.frameId === frame.id);
        frameInteriors.forEach(interior => {
          const interiorMat = new THREE.MeshStandardMaterial({ color: 0x8b7355, roughness: 0.8, metalness: 0.05 });

          if (interior.kind === 'shelf') {
            const shelfGeo = new THREE.BoxGeometry(frame.width - 5, 1.8, frame.depth - 5);
            const shelfMesh = new THREE.Mesh(shelfGeo, interiorMat);
            shelfMesh.position.set(frame.x + frame.width / 2, interior.y, 0);
            shelfMesh.castShadow = true; shelfMesh.receiveShadow = true;
            frameGroup.add(shelfMesh);
          } else if (interior.kind === 'drawer') {
            const drawerGeo = new THREE.BoxGeometry(frame.width - 5, 30, frame.depth - 5);
            const drawerMesh = new THREE.Mesh(drawerGeo, interiorMat);
            drawerMesh.position.set(frame.x + frame.width / 2, interior.y, 0);
            drawerMesh.castShadow = true; drawerMesh.receiveShadow = true;
            frameGroup.add(drawerMesh);
          } else if (interior.kind === 'rail') {
            const railGeo = new THREE.CylinderGeometry(1, 1, frame.width - 10, 16);
            railGeo.rotateZ(Math.PI / 2);
            const railMesh = new THREE.Mesh(railGeo, new THREE.MeshStandardMaterial({ color: 0xcccccc, metalness: 0.8, roughness: 0.2 }));
            railMesh.position.set(frame.x + frame.width / 2, interior.y, 0);
            railMesh.castShadow = true; railMesh.receiveShadow = true;
            frameGroup.add(railMesh);
          } else if (interior.kind === 'basket') {
            const basketGeo = new THREE.BoxGeometry(frame.width - 5, 20, frame.depth - 5);
            const basketMesh = new THREE.Mesh(basketGeo, interiorMat);
            basketMesh.position.set(frame.x + frame.width / 2, interior.y, 0);
            basketMesh.castShadow = true; basketMesh.receiveShadow = true;
            frameGroup.add(basketMesh);
          } else if (interior.kind === 'shoe-shelf') {
            const shoeShelfGeo = new THREE.BoxGeometry(frame.width - 5, 1.8, frame.depth - 5);
            const shoeShelfMesh = new THREE.Mesh(shoeShelfGeo, interiorMat);
            shoeShelfMesh.rotation.z = 0.26;
            shoeShelfMesh.position.set(frame.x + frame.width / 2, interior.y, 0);
            shoeShelfMesh.castShadow = true; shoeShelfMesh.receiveShadow = true;
            frameGroup.add(shoeShelfMesh);
          } else if (interior.kind === 'pull-out-tray') {
            const trayGeo = new THREE.BoxGeometry(frame.width - 5, 4, frame.depth - 5);
            const trayMesh = new THREE.Mesh(trayGeo, new THREE.MeshStandardMaterial({ color: 0xf0ede8, roughness: 0.7, metalness: 0.05 }));
            trayMesh.position.set(frame.x + frame.width / 2, interior.y, 0);
            trayMesh.castShadow = true; trayMesh.receiveShadow = true;
            frameGroup.add(trayMesh);
          }
        });

        // Doors — left-hinged panels come first so cumulative offsetX is correct
        const frameDoors = doors
          .filter(d => d.frameId === frame.id)
          .sort((a, b) => {
            if (a.hinge === 'left' && b.hinge !== 'left') return -1;
            if (a.hinge !== 'left' && b.hinge === 'left') return 1;
            return 0;
          });

        const buildDoorMat = (door: typeof frameDoors[0]) => {
          const doorColorMap: Record<string, number> = {
            white: 0xf8f8f8, beige: 0xf0e5d8, gray: 0xaaaaaa, black: 0x222222, 'dark-gray': 0x3d3d3d,
          };
          const doorColor = doorColorMap[door.color] ?? 0xf8f8f8;
          if (door.style === 'mirror') return new THREE.MeshStandardMaterial({ color: 0xcccccc, metalness: 0.9, roughness: 0.1 });
          if (door.style === 'glass') return new THREE.MeshPhysicalMaterial({ color: doorColor, transparent: true, opacity: 0.3, metalness: 0.1, roughness: 0.1, transmission: 0.7 });
          if (door.style === 'frosted-glass') return new THREE.MeshPhysicalMaterial({ color: 0xdde8ee, transparent: true, opacity: 0.55, roughness: 0.4, metalness: 0.05, transmission: 0.4 });
          if (door.style === 'wood-effect') return new THREE.MeshStandardMaterial({ color: 0xa0724a, roughness: 0.85, metalness: 0.0 });
          return new THREE.MeshStandardMaterial({ color: doorColor, roughness: 0.6, metalness: 0.05 });
        };

        let doorOffsetX = 0;
        frameDoors.forEach(door => {
          const panelW = door.panelWidth ?? getFrameWidth(frame);
          const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(panelW, frame.height, 1.5), buildDoorMat(door));
          doorMesh.position.set(frame.x + doorOffsetX + panelW / 2, frame.height / 2, frame.depth / 2 + 1.5);
          doorMesh.castShadow = true; doorMesh.receiveShadow = true;
          frameGroup.add(doorMesh);

          const doorHandle = handles.find(h => h.doorId === door.id);
          if (doorHandle && doorHandle.type !== 'none') {
            const handleColorMap: Record<string, number> = { silver: 0xc0c0c0, black: 0x222222, brass: 0xb5a642, white: 0xf0f0f0 };
            const handleMat = new THREE.MeshStandardMaterial({ color: handleColorMap[doorHandle.color] ?? 0xc0c0c0, metalness: 0.7, roughness: 0.3 });
            const doorFaceZ = frame.depth / 2 + 3.0;
            const panelCenterX = frame.x + doorOffsetX + panelW / 2;
            // Handle sits on the opening edge (opposite side from hinge)
            const handleX = door.hinge === 'left'
              ? panelCenterX + panelW * 0.35
              : panelCenterX - panelW * 0.35;
            const midY = frame.height / 2;

            let handleMesh: THREE.Mesh | null = null;
            if (doorHandle.type === 'bar-small') {
              handleMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 9.6, 8), handleMat);
            } else if (doorHandle.type === 'bar-large') {
              handleMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 25.6, 8), handleMat);
            } else if (doorHandle.type === 'knob-round') {
              handleMesh = new THREE.Mesh(new THREE.SphereGeometry(1.5, 8, 8), handleMat);
            } else if (doorHandle.type === 'knob-square') {
              handleMesh = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.5, 2.5), handleMat);
            }
            if (handleMesh) {
              handleMesh.position.set(handleX, midY, doorFaceZ);
              handleMesh.castShadow = true;
              frameGroup.add(handleMesh);
            }
          }

          doorOffsetX += panelW;
        });

      } else {
        // Corner frame — L-shaped
        const colorDefs: Record<string, { outer: number; inner: number; roughness: number }> = {
          white: { outer: 0xffffff, inner: 0xf5f5f5, roughness: 0.4 },
          beige: { outer: 0xe0d4b8, inner: 0xcec2a8, roughness: 0.5 },
          gray: { outer: 0xa6a6a6, inner: 0x989898, roughness: 0.5 },
          'dark-gray': { outer: 0x3d3d3d, inner: 0x2e2e2e, roughness: 0.55 },
        };
        const colorDef = colorDefs[frame.color] || colorDefs.white;

        const panelThickness = 1.8;
        const arm100Width = 100;
        const arm50Width = 53;
        const depth = frame.depth;
        const height = frame.height;
        const isRightCorner = frame.orientation === 'right';

        const outerMat = new THREE.MeshStandardMaterial({ color: colorDef.outer, roughness: colorDef.roughness, metalness: 0.05 });
        const innerMat = new THREE.MeshStandardMaterial({ color: colorDef.inner, roughness: colorDef.roughness, metalness: 0.05 });

        const cornerGroup = new THREE.Group();
        cornerGroup.userData.frameId = frame.id;

        const arm50Group = new THREE.Group();
        const sidePanelDepth = 35;

        const topGeo = new THREE.BoxGeometry(arm50Width, panelThickness, depth);
        const topMesh = new THREE.Mesh(topGeo, outerMat);
        topMesh.position.set(frame.x + arm50Width / 2, height - panelThickness / 2, 0);
        topMesh.castShadow = true; topMesh.receiveShadow = true;
        arm50Group.add(topMesh);

        const bottomGeo = new THREE.BoxGeometry(arm50Width, panelThickness, depth);
        const bottomMesh = new THREE.Mesh(bottomGeo, outerMat);
        bottomMesh.position.set(frame.x + arm50Width / 2, panelThickness / 2, 0);
        bottomMesh.castShadow = true; bottomMesh.receiveShadow = true;
        arm50Group.add(bottomMesh);

        const shallowZ = -depth / 2 + sidePanelDepth / 2;

        const leftPanelDepth = isRightCorner ? depth : sidePanelDepth;
        const leftGeo = new THREE.BoxGeometry(panelThickness, height, leftPanelDepth);
        const leftMesh = new THREE.Mesh(leftGeo, outerMat);
        leftMesh.position.set(frame.x + panelThickness / 2, height / 2, leftPanelDepth === depth ? 0 : shallowZ);
        leftMesh.castShadow = true; leftMesh.receiveShadow = true;
        arm50Group.add(leftMesh);

        const rightPanelDepth = isRightCorner ? sidePanelDepth : depth;
        const rightGeo = new THREE.BoxGeometry(panelThickness, height, rightPanelDepth);
        const rightMesh = new THREE.Mesh(rightGeo, outerMat);
        rightMesh.position.set(frame.x + arm50Width - panelThickness / 2, height / 2, rightPanelDepth === depth ? 0 : shallowZ);
        rightMesh.castShadow = true; rightMesh.receiveShadow = true;
        arm50Group.add(rightMesh);

        const innerBackGeo = new THREE.BoxGeometry(arm50Width - 2 * panelThickness, height - 2 * panelThickness, panelThickness);
        const innerBackMesh = new THREE.Mesh(innerBackGeo, innerMat);
        innerBackMesh.position.set(frame.x + arm50Width / 2, height / 2, -depth / 2 + panelThickness / 2);
        innerBackMesh.castShadow = true; innerBackMesh.receiveShadow = true;
        arm50Group.add(innerBackMesh);

        cornerGroup.add(arm50Group);

        const arm100 = createRealisticFrame(arm100Width, height, depth, frame.color, 0, false, `${frame.id}-arm100`);
        const armRotationY = isRightCorner ? -Math.PI / 2 : Math.PI / 2;
        const armPosX = frame.x + (isRightCorner ? arm50Width + depth / 2 : -depth / 2);
        const armPosZ = -depth / 2 + 8 + (isRightCorner ? 0 : arm100Width);
        arm100.rotation.y = armRotationY;
        arm100.position.set(armPosX, 0, armPosZ);
        cornerGroup.add(arm100);

        if (isSelected) {
          const highlightMat = new THREE.LineBasicMaterial({ color: 0x2563eb, linewidth: 3 });
          const highlight50Geo = new THREE.BoxGeometry(arm50Width + 1, height + 1, depth + 1);
          const highlight50 = new THREE.LineSegments(new THREE.EdgesGeometry(highlight50Geo), highlightMat);
          highlight50.position.set(frame.x + arm50Width / 2, height / 2, 0);
          cornerGroup.add(highlight50);

          const highlight100Geo = new THREE.BoxGeometry(depth + 1, height + 1, arm100Width + 1);
          const highlight100 = new THREE.LineSegments(new THREE.EdgesGeometry(highlight100Geo), highlightMat);
          highlight100.position.set(frame.x + (isRightCorner ? arm50Width + depth / 2 : -depth / 2), height / 2, -depth / 2 + 8 + arm100Width / 2);
          cornerGroup.add(highlight100);
        }

        if (dragStateRef.current.isDragging) cornerGroup.visible = false;

        frameGroup.add(cornerGroup);

        const frameInteriors = interiors.filter(i => i.frameId === frame.id);
        frameInteriors.forEach(interior => {
          const interiorMat = new THREE.MeshStandardMaterial({ color: 0x8b7355, roughness: 0.8 });
          if (interior.kind === 'shelf') {
            const shelfThickness = 1.8;
            const shelf50Geo = new THREE.BoxGeometry(arm50Width - 5, shelfThickness, depth - 5);
            const shelf50Mesh = new THREE.Mesh(shelf50Geo, interiorMat);
            shelf50Mesh.position.set(frame.x + arm50Width / 2, interior.y, 0);
            shelf50Mesh.castShadow = true; shelf50Mesh.receiveShadow = true;
            frameGroup.add(shelf50Mesh);

            const shelf100Geo = new THREE.BoxGeometry(arm100Width - 5, shelfThickness, depth - 5);
            const shelf100Mesh = new THREE.Mesh(shelf100Geo, interiorMat);
            shelf100Mesh.rotation.y = isRightCorner ? -Math.PI / 2 : Math.PI / 2;
            shelf100Mesh.position.set(frame.x + (isRightCorner ? arm50Width + depth / 2 : -depth / 2), interior.y, -depth / 2 + 8 + arm100Width / 2);
            shelf100Mesh.castShadow = true; shelf100Mesh.receiveShadow = true;
            frameGroup.add(shelf100Mesh);
          } else if (interior.kind === 'basket') {
            const basket50Geo = new THREE.BoxGeometry(arm50Width - 5, 20, depth - 5);
            const basket50Mesh = new THREE.Mesh(basket50Geo, interiorMat);
            basket50Mesh.position.set(frame.x + arm50Width / 2, interior.y, 0);
            basket50Mesh.castShadow = true; basket50Mesh.receiveShadow = true;
            frameGroup.add(basket50Mesh);
          }
        });

        // Doors for corner frame — two 50 cm panels meeting at the inner corner
        // sorted: hinge='left' first, hinge='right' second (matches buildDoorSpec output)
        const cornerDoors = doors
          .filter(d => d.frameId === frame.id)
          .sort((a, b) => {
            if (a.hinge === 'left' && b.hinge !== 'left') return -1;
            if (a.hinge !== 'left' && b.hinge === 'left') return 1;
            return 0;
          });
        if (cornerDoors.length > 0) {
          const makeMat = (door: typeof cornerDoors[0]): THREE.Material => {
            const dcm: Record<string, number> = { white: 0xf8f8f8, beige: 0xf0e5d8, gray: 0xaaaaaa, black: 0x222222, 'dark-gray': 0x3d3d3d };
            const c = dcm[door.color] ?? 0xf8f8f8;
            if (door.style === 'mirror') return new THREE.MeshStandardMaterial({ color: 0xcccccc, metalness: 0.9, roughness: 0.1 });
            if (door.style === 'glass') return new THREE.MeshPhysicalMaterial({ color: c, transparent: true, opacity: 0.3, metalness: 0.1, roughness: 0.1, transmission: 0.7 });
            if (door.style === 'frosted-glass') return new THREE.MeshPhysicalMaterial({ color: 0xdde8ee, transparent: true, opacity: 0.55, roughness: 0.4, metalness: 0.05, transmission: 0.4 });
            if (door.style === 'wood-effect') return new THREE.MeshStandardMaterial({ color: 0xa0724a, roughness: 0.85, metalness: 0.0 });
            return new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, metalness: 0.05 });
          };
          const pW = 50; // each panel is 50 cm
          const pH = height;
          // arm100 door sits on the FRONT portion of arm100 — the section that extends
          // beyond arm50's front face (Z > depth/2), so it never clips inside arm50.
          // World Z range: depth/2 → depth/2 + pW; center = depth/2 + pW/2
          const arm100CenterZ = depth / 2 + pW / 2;

          if (isRightCorner) {
            // hinge=left → arm50 door (front face, right-aligned to inner corner)
            const m1 = new THREE.Mesh(new THREE.BoxGeometry(pW, pH, 1.5), makeMat(cornerDoors[0]));
            m1.position.set(frame.x + arm50Width - pW / 2, pH / 2, depth / 2 + 0.75);
            m1.castShadow = true; m1.receiveShadow = true;
            frameGroup.add(m1);
            if (cornerDoors.length > 1) {
              // hinge=right → arm100 door; face at X = frame.x + arm50Width, normal -X
              // door placed in FRONT of face (toward room = -X → subtract 0.75)
              const m2 = new THREE.Mesh(new THREE.BoxGeometry(1.5, pH, pW), makeMat(cornerDoors[1]));
              m2.position.set(frame.x + arm50Width - 0.75, pH / 2, arm100CenterZ);
              m2.castShadow = true; m2.receiveShadow = true;
              frameGroup.add(m2);
            }
          } else {
            // LEFT corner
            // hinge=right → arm50 door (front face, right-aligned within arm50)
            const arm50DoorIdx = cornerDoors.findIndex(d => d.hinge === 'right');
            const arm100DoorIdx = cornerDoors.findIndex(d => d.hinge === 'left');
            if (arm50DoorIdx !== -1) {
              const m1 = new THREE.Mesh(new THREE.BoxGeometry(pW, pH, 1.5), makeMat(cornerDoors[arm50DoorIdx]));
              m1.position.set(frame.x + arm50Width - pW / 2, pH / 2, depth / 2 + 0.75);
              m1.castShadow = true; m1.receiveShadow = true;
              frameGroup.add(m1);
            }
            if (arm100DoorIdx !== -1) {
              // hinge=left → arm100 door; face at X = frame.x, normal +X
              // door placed in FRONT of face (toward room = +X → add 0.75)
              const m2 = new THREE.Mesh(new THREE.BoxGeometry(1.5, pH, pW), makeMat(cornerDoors[arm100DoorIdx]));
              m2.position.set(frame.x + 0.75, pH / 2, arm100CenterZ);
              m2.castShadow = true; m2.receiveShadow = true;
              frameGroup.add(m2);
            }
          }
        }
      }
    });

    // ── Width labels (CSS2DObjects — fixed pixel size at any camera distance) ──
    const frontRegular = frames.filter(f => f.wall !== 'left-side' && f.wall !== 'right-side' && f.type === 'regular');
    if (frontRegular.length > 0) {
      const maxH = frontRegular[0].height;
      let totalW = 0;
      let minCX = Infinity, maxCX = -Infinity;

      frontRegular.forEach(f => {
        const fw = getFrameWidth(f);
        totalW += fw;
        const cx = f.x + fw / 2;
        if (cx < minCX) minCX = cx;
        if (cx > maxCX) maxCX = cx;

        const label = makeWidthLabel(`${fw} cm`);
        label.position.set(cx, maxH + 12, 0);
        frameGroup.add(label);
      });

      if (frontRegular.length > 1) {
        const totalLabel = makeWidthLabel(`Total: ${totalW} cm`, true);
        totalLabel.position.set((minCX + maxCX) / 2, maxH + 26, 0);
        frameGroup.add(totalLabel);
      }
    }
  }, [frames, interiors, doors, handles, selectedFrameId]);

  // ─── Camera repositioning — only when frames are added/removed, not reordered ───
  useEffect(() => {
    if (!sceneRef.current) return;
    if (skipCameraUpdateRef.current || dragStateRef.current.isDragging) return;

    const frontFrames = frames.filter(f => f.wall !== 'left-side' && f.wall !== 'right-side');
    const allFrames = frames;

    // Build a structural key: count + total front width. Reordering doesn't change either,
    // so the camera stays still. Adding/removing a frame changes count → camera repositions.
    const totalFrontWidth = frontFrames.reduce((s, f) => s + getFrameWidth(f), 0);
    const cameraKey = `${frames.length}:${totalFrontWidth}`;
    if (cameraKey === prevCameraKeyRef.current) return;
    prevCameraKeyRef.current = cameraKey;

    if (allFrames.length > 0) {
      const minX = Math.min(...frontFrames.map(f => {
        if (f.type === 'corner' && (f as CornerFrame).orientation === 'left') return f.x - f.depth;
        return f.x;
      }), 0);

      const maxX = Math.max(...frontFrames.map(f => f.x + getFrameWidth(f)), 0);
      const totalWidth = maxX - minX;
      const centerX = (minX + maxX) / 2;
      const avgHeight = allFrames.reduce((sum, f) => sum + f.height, 0) / allFrames.length;

      const distance = Math.max(totalWidth * 0.7, avgHeight * 1.1, 250);
      const cameraHeight = avgHeight * 0.6;
      const cameraX = centerX - totalWidth * 0.15;

      sceneRef.current.camera.position.set(cameraX, cameraHeight, distance);
      sceneRef.current.controls.target.set(centerX, avgHeight / 2, 0);
      sceneRef.current.controls.update();
    } else {
      sceneRef.current.camera.position.set(100, 100, 250);
      sceneRef.current.controls.target.set(50, 100, 0);
      sceneRef.current.controls.update();
    }
  }, [frames]); // selectedFrameId intentionally excluded — camera must not jump on select

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full bg-muted/20 rounded-lg"
      data-testid="scene-3d"
    />
  );
}
