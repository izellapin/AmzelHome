import { useState, useMemo, useEffect, useRef, useCallback } from "react";
import { useLocation } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { ToastAction } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { AlertCircle, ArrowRight, TriangleAlert, Save } from "lucide-react";
import Scene3D from "./Scene3D";
import FramesPanel from "./FramesPanel";
import DoorsPanel from "./DoorsPanel";
import HandlesPanel from "./HandlesPanel";
import InteriorsPanel from "./InteriorsPanel";
import SummaryPanel from "./SummaryPanel";
import type { BuildState, Frame, RegularFrame, CornerFrame, Door, Handle, InteriorItem, BuildStep, ConfiguredProduct, WardrobeConfiguration, Height, Depth } from "@shared/schema";
import { getCornerFrameWidth } from "@shared/schema";
import { canAccessStep, getStepDisabledReason, calculateTotalWidth, removeFrameCascade, getFrameWidth, hasInteriorCollision } from "@shared/buildState";
import { calculateTotalPrice } from "@shared/pricing";
import { useCatalog } from "@/lib/catalogContext";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

interface PaxConfiguratorProps {
  onAddToCart?: (config: Omit<ConfiguredProduct, 'id'>) => void;
}

export default function PaxConfigurator({ onAddToCart }: PaxConfiguratorProps) {
  const catalog = useCatalog();
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [configId, setConfigId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const canvasDataUrlRef = useRef<(() => string) | null>(null);

  const [buildState, setBuildState] = useState<BuildState>({
    step: 'frames',
    frames: [],
    doors: [],
    handles: [],
    interiors: [],
    totalWidthCm: 0,
    globalHeight: 236,
    globalDepth: 58,
  });

  const [roomSize, setRoomSize] = useState({ width: 400, depth: 350, height: 270 });
  const [roomSetupDone, setRoomSetupDone] = useState(false);

  const [selectedFrameId, setSelectedFrameId] = useState<string | undefined>();
  const [activeTab, setActiveTab] = useState<BuildStep | 'summary'>(buildState.step);

  const handleUpdateGlobalDimensions = (
    height?: number,
    depth?: number
  ) => {
    setBuildState(prev => {
      const newHeight = height ?? prev.globalHeight;
      const newDepth = depth ?? prev.globalDepth;

      // Update all existing frames with new height/depth (width stays as-is per frame)
      const updatedFrames = prev.frames.map(frame => ({
        ...frame,
        height: newHeight as Height,
        depth: newDepth as Depth,
      }));

      return {
        ...prev,
        globalHeight: newHeight as Height,
        globalDepth: newDepth as Depth,
        frames: updatedFrames,
      };
    });
  };

  const handleAddFrame = (frame: Omit<Frame, 'id'>) => {
    // Defense-in-depth: block front-wall frames that would overflow the room.
    // The UI buttons are already disabled, but this prevents any programmatic bypass.
    const isFrontWallAdd = frame.wall !== 'left-side' && frame.wall !== 'right-side';
    if (roomSetupDone && isFrontWallAdd) {
      const newFrameWidth = frame.type === 'regular' ? (frame as Omit<RegularFrame, 'id'>).width : getCornerFrameWidth(frame.depth);
      if (frontWallWidth + newFrameWidth > roomSize.width) {
        return;
      }
    }

    const id = `frame-${Date.now()}`;
    const isLeftCorner = frame.type === 'corner' && (frame as Omit<CornerFrame, 'id'>).orientation === 'left';

    setBuildState(prev => {
      let x: number;
      let baseFrames: Frame[];
      let wall: 'left-side' | 'right-side' | undefined;

      const hasRightCorner = prev.frames.some(
        f => f.type === 'corner' && (f as CornerFrame).orientation === 'right'
      );
      const hasLeftCorner = prev.frames.some(
        f => f.type === 'corner' && (f as CornerFrame).orientation === 'left'
      );
      const requestedWall = frame.wall; // explicit wall from FramesPanel

      if (isLeftCorner) {
        // Left corner always at x=0; shift all front-wall frames right to make room
        x = 0;
        baseFrames = prev.frames.map(f =>
          (f.wall !== 'left-side' && f.wall !== 'right-side') ? { ...f, x: f.x + getCornerFrameWidth(frame.depth) } : f
        );
      } else if (frame.type === 'regular') {
        if (requestedWall === 'left-side' && hasLeftCorner) {
          x = prev.frames.filter(f => f.wall === 'left-side').reduce((sum, f) => sum + getFrameWidth(f), 0);
          baseFrames = prev.frames;
          wall = 'left-side';
        } else if (requestedWall === 'right-side' && hasRightCorner) {
          x = prev.frames.filter(f => f.wall === 'right-side').reduce((sum, f) => sum + getFrameWidth(f), 0);
          baseFrames = prev.frames;
          wall = 'right-side';
        } else if (!requestedWall && hasRightCorner) {
          // Legacy auto-routing: unspecified wall + right corner → right-side
          x = prev.frames.filter(f => f.wall === 'right-side').reduce((sum, f) => sum + getFrameWidth(f), 0);
          baseFrames = prev.frames;
          wall = 'right-side';
        } else {
          x = calculateTotalWidth(prev.frames);
          baseFrames = prev.frames;
        }
      } else {
        x = calculateTotalWidth(prev.frames);
        baseFrames = prev.frames;
      }

      const newFrame: Frame = {
        ...frame,
        id,
        x,
        height: prev.globalHeight,
        depth: prev.globalDepth,
        ...(wall ? { wall } : { wall: undefined }),
      } as Frame;

      const isSideFrame = wall === 'left-side' || wall === 'right-side';
      const frontFrames = [
        ...baseFrames.filter(f => f.wall !== 'left-side' && f.wall !== 'right-side'),
        ...(!isSideFrame ? [newFrame] : []),
      ].sort((a, b) => a.x - b.x);
      const rightSideFrames = [
        ...baseFrames.filter(f => f.wall === 'right-side'),
        ...(wall === 'right-side' ? [newFrame] : []),
      ];
      const leftSideFrames = [
        ...baseFrames.filter(f => f.wall === 'left-side'),
        ...(wall === 'left-side' ? [newFrame] : []),
      ];
      const newFrames = [...frontFrames, ...rightSideFrames, ...leftSideFrames];

      return {
        ...prev,
        frames: newFrames,
        totalWidthCm: calculateTotalWidth(newFrames),
      };
    });
    setSelectedFrameId(id);
  };

  const handleRemoveFrame = (frameId: string) => {
    const frameToRemove = buildState.frames.find(f => f.id === frameId);
    const isRightCorner = frameToRemove?.type === 'corner' && (frameToRemove as CornerFrame).orientation === 'right';
    const isLeftCorner = frameToRemove?.type === 'corner' && (frameToRemove as CornerFrame).orientation === 'left';

    let updatedState = removeFrameCascade(buildState, frameId);

    if (isRightCorner) {
      const rightSideIds = updatedState.frames.filter(f => f.wall === 'right-side').map(f => f.id);
      for (const sid of rightSideIds) updatedState = removeFrameCascade(updatedState, sid);
    }
    if (isLeftCorner) {
      const leftSideIds = updatedState.frames.filter(f => f.wall === 'left-side').map(f => f.id);
      for (const sid of leftSideIds) updatedState = removeFrameCascade(updatedState, sid);
    }

    let newX = 0;
    const frontFrames = updatedState.frames
      .filter(f => f.wall !== 'left-side' && f.wall !== 'right-side')
      .map(f => { const frame = { ...f, x: newX }; newX += getFrameWidth(f); return frame; });

    let rightX = 0;
    const rightSideFrames = updatedState.frames
      .filter(f => f.wall === 'right-side')
      .map(f => { const frame = { ...f, x: rightX }; rightX += getFrameWidth(f); return frame; });

    let leftX = 0;
    const leftSideFrames = updatedState.frames
      .filter(f => f.wall === 'left-side')
      .map(f => { const frame = { ...f, x: leftX }; leftX += getFrameWidth(f); return frame; });

    const allFrames = [...frontFrames, ...rightSideFrames, ...leftSideFrames];

    setBuildState({ ...updatedState, frames: allFrames, totalWidthCm: calculateTotalWidth(allFrames) });

    if (selectedFrameId === frameId) setSelectedFrameId(undefined);
  };

  const handleMoveFrameWall = (frameId: string, targetWall: 'front' | 'left-side' | 'right-side') => {
    setBuildState(prev => {
      const frame = prev.frames.find(f => f.id === frameId);
      if (!frame || frame.type !== 'regular') return prev;

      const newWall: 'left-side' | 'right-side' | undefined = targetWall === 'front' ? undefined : targetWall;
      const updatedFrame = { ...frame, wall: newWall } as Frame;
      const allFrames = prev.frames.map(f => f.id === frameId ? updatedFrame : f);

      let xFront = 0;
      const frontWithPos = allFrames
        .filter(f => f.wall !== 'left-side' && f.wall !== 'right-side')
        .sort((a, b) => a.x - b.x)
        .map(f => { const r = { ...f, x: xFront }; xFront += getFrameWidth(f); return r; });

      let xRight = 0;
      const rightWithPos = allFrames
        .filter(f => f.wall === 'right-side')
        .map(f => { const r = { ...f, x: xRight }; xRight += getFrameWidth(f); return r; });

      let xLeft = 0;
      const leftWithPos = allFrames
        .filter(f => f.wall === 'left-side')
        .map(f => { const r = { ...f, x: xLeft }; xLeft += getFrameWidth(f); return r; });

      const newFrames = [...frontWithPos, ...rightWithPos, ...leftWithPos];
      return { ...prev, frames: newFrames, totalWidthCm: calculateTotalWidth(newFrames) };
    });
  };

  const handlePositionFrame = (frameId: string, newX: number) => {
    setBuildState(prev => {
      const frames = prev.frames.map(f => f.id === frameId ? { ...f, x: newX } : f);
      return { ...prev, frames, totalWidthCm: calculateTotalWidth(frames) };
    });
  };

  const handleReorderFrames = (frameIds: string[]) => {
    setBuildState(prev => {
      const frameMap = new Map(prev.frames.map(f => [f.id, f]));

      const frontWallReordered = frameIds
        .map(id => frameMap.get(id)!)
        .filter(f => f && f.wall !== 'left-side' && f.wall !== 'right-side');

      const leftCorner = frontWallReordered.find(
        f => f.type === 'corner' && (f as CornerFrame).orientation === 'left'
      ) as CornerFrame | undefined;
      const rightCorner = frontWallReordered.find(
        f => f.type === 'corner' && (f as CornerFrame).orientation === 'right'
      ) as CornerFrame | undefined;
      const regularFront = frontWallReordered.filter(f => f.type !== 'corner');

      const orderedFront: Frame[] = [
        ...(leftCorner ? [leftCorner] : []),
        ...regularFront,
        ...(rightCorner ? [rightCorner] : []),
      ];

      let newX = 0;
      const frontWithPositions = orderedFront.map(f => {
        const frame = { ...f, x: newX }; newX += getFrameWidth(f); return frame;
      });

      const rightSideIdsInOrder = frameIds.filter(id => frameMap.get(id)?.wall === 'right-side');
      const rightSideOrdered = rightSideIdsInOrder.length > 0
        ? rightSideIdsInOrder.map(id => frameMap.get(id)).filter((f): f is Frame => f != null)
        : prev.frames.filter(f => f.wall === 'right-side');
      let rightX = 0;
      const rightSideWithPositions = rightSideOrdered.map(f => {
        const frame = { ...f, x: rightX }; rightX += getFrameWidth(f); return frame;
      });

      const leftSideIdsInOrder = frameIds.filter(id => frameMap.get(id)?.wall === 'left-side');
      const leftSideOrdered = leftSideIdsInOrder.length > 0
        ? leftSideIdsInOrder.map(id => frameMap.get(id)).filter((f): f is Frame => f != null)
        : prev.frames.filter(f => f.wall === 'left-side');
      let leftX = 0;
      const leftSideWithPositions = leftSideOrdered.map(f => {
        const frame = { ...f, x: leftX }; leftX += getFrameWidth(f); return frame;
      });

      const allFrames = [...frontWithPositions, ...rightSideWithPositions, ...leftSideWithPositions];
      return { ...prev, frames: allFrames, totalWidthCm: calculateTotalWidth(allFrames) };
    });
  };

  const handleAddDoors = (newDoors: Omit<Door, 'id'>[]) => {
    // Guard: reject any door whose frame already has a door (defense-in-depth; UI also blocks this)
    const existingFrameIds = new Set(buildState.doors.map(d => d.frameId));
    const filtered = newDoors.filter(d => !existingFrameIds.has(d.frameId));
    if (filtered.length === 0) return;
    const withIds = filtered.map((d, i) => ({ ...d, id: `door-${Date.now()}-${i}` }));
    setBuildState(prev => ({
      ...prev,
      doors: [...prev.doors, ...withIds],
    }));
  };

  const handleRemoveDoor = (doorId: string) => {
    setBuildState(prev => ({
      ...prev,
      doors: prev.doors.filter(d => d.id !== doorId),
      handles: prev.handles.filter(h => h.doorId !== doorId),
    }));
  };

  const handleAddHandle = (handle: Omit<Handle, 'id'>) => {
    const id = `handle-${Date.now()}`;
    setBuildState(prev => ({
      ...prev,
      handles: [...prev.handles, { ...handle, id }],
    }));
  };

  const handleRemoveHandle = (handleId: string) => {
    setBuildState(prev => ({
      ...prev,
      handles: prev.handles.filter(h => h.id !== handleId),
    }));
  };

  const handleAddInterior = (interior: Omit<InteriorItem, 'id'>) => {
    const id = `interior-${Date.now()}`;
    setBuildState(prev => ({
      ...prev,
      interiors: [...prev.interiors, { ...interior, id }],
    }));
  };

  const handleRemoveInterior = (interiorId: string) => {
    setBuildState(prev => ({
      ...prev,
      interiors: prev.interiors.filter(i => i.id !== interiorId),
    }));
  };

  const handleApplyColorToAll = (color: string) => {
    setBuildState(prev => ({
      ...prev,
      frames: prev.frames.map(f => ({ ...f, color })),
    }));
  };

  const handleStepChange = (step: string) => {
    if (step === 'summary' && buildState.frames.length > 0) {
      setActiveTab('summary');
      return;
    }
    if (canAccessStep(buildState, step as BuildStep)) {
      setBuildState(prev => ({ ...prev, step: step as BuildStep }));
      setActiveTab(step as BuildStep);
    }
  };

  const totalPrice = useMemo(() => {
    return calculateTotalPrice(
      buildState.frames,
      buildState.doors,
      buildState.handles,
      buildState.interiors,
      { colors: catalog.colors, handles: catalog.handles }
    );
  }, [buildState.frames, buildState.doors, buildState.handles, buildState.interiors, catalog.colors, catalog.handles]);

  // Front-wall width only (excludes side-wall frames) — compared against room width
  const frontWallWidth = useMemo(() => {
    return buildState.frames
      .filter(f => f.wall !== 'left-side' && f.wall !== 'right-side')
      .reduce((sum, f) => sum + getFrameWidth(f), 0);
  }, [buildState.frames]);

  const widthOverflow = roomSetupDone && frontWallWidth > roomSize.width
    ? frontWallWidth - roomSize.width
    : 0;

  // Fix 3 — validate existing layout when room setup completes (catches stale/buggy saves)
  useEffect(() => {
    if (!roomSetupDone || buildState.frames.length === 0) return;
    const frontFrames = buildState.frames.filter(f => f.wall !== 'left-side' && f.wall !== 'right-side');
    let runningTotal = 0;
    for (const frame of frontFrames) {
      const w = getFrameWidth(frame);
      runningTotal += w;
      if (runningTotal > roomSize.width) {
        const label = frame.type === 'regular'
          ? `regular ${(frame as RegularFrame).width}cm`
          : `corner-${(frame as CornerFrame).orientation} ${getCornerFrameWidth(frame.depth)}cm`;
        console.warn(
          `[AmzelHome] Layout overflow: frame "${frame.id}" (${label}) pushes cumulative front-wall width to ${runningTotal} cm, which exceeds room width ${roomSize.width} cm`
        );
      }
    }
  }, [roomSetupDone, roomSize.width]); // re-run if room dimensions change

  // Load config from URL ?config=<id> on mount
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("config");
    if (!id) return;
    fetch(`/api/configurations/${id}`)
      .then(r => r.ok ? r.json() : null)
      .then((json: { data: { id: string; buildState: BuildState } } | null) => {
        if (json?.data?.buildState) {
          setBuildState(json.data.buildState);
          setConfigId(json.data.id);
        } else {
          toast({ title: "Design not found", description: "The shared design could not be loaded.", variant: "destructive" });
        }
      })
      .catch(() => toast({ title: "Design not found", description: "Could not reach the server.", variant: "destructive" }));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSave = useCallback(async () => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      let savedId = configId;
      if (savedId) {
        await apiRequest("PUT", `/api/configurations/${savedId}`, { buildState });
      } else {
        const res = await apiRequest("POST", "/api/configurations", { buildState });
        const json = await res.json() as { data: { id: string } };
        savedId = json.data.id;
        setConfigId(savedId);
        const url = new URL(window.location.href);
        url.searchParams.set("config", savedId!);
        window.history.replaceState({}, "", url.toString());
      }
      toast({
        title: "Design saved",
        description: "Copy link to share",
        action: (
          <ToastAction
            altText="Copy shareable link"
            onClick={() => {
              const url = new URL(window.location.href);
              url.searchParams.set("config", savedId!);
              navigator.clipboard.writeText(url.toString()).then(() => {
                toast({ title: "Link copied!" });
              });
            }}
          >
            Copy link
          </ToastAction>
        ),
      });
    } catch {
      toast({ title: "Save failed", description: "Could not save your design.", variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  }, [buildState, configId, isSaving, toast]);

  // Autosave every 30s when a configId is already set
  useEffect(() => {
    if (!configId) return;
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = setTimeout(() => {
      apiRequest("PUT", `/api/configurations/${configId}`, { buildState }).catch(() => { /* silent autosave failure */ });
    }, 30_000);
    return () => {
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    };
  }, [buildState, configId]);

  const handleAddToCart = () => {
    if (configId) {
      setLocation(`/checkout?config=${configId}&total=${totalPrice}`);
    } else {
      // No saved config yet — call legacy onAddToCart if provided
      const configuration: WardrobeConfiguration = { buildState };
      onAddToCart?.({ productType: 'wardrobe', configuration, basePrice: totalPrice, totalPrice });
    }
  };

  const stepCounts = {
    frames: buildState.frames.length,
    doors: buildState.doors.length,
    handles: buildState.handles.length,
    interiors: buildState.interiors.length,
  };

  return (
    <div className="h-screen flex flex-col">
      <div className="flex-1 grid lg:grid-cols-[1fr,400px] gap-4 p-4 overflow-hidden">
        <div className="h-full rounded-lg overflow-hidden border">
          <Scene3D
            frames={buildState.frames}
            interiors={buildState.interiors}
            doors={buildState.doors}
            handles={buildState.handles}
            selectedFrameId={selectedFrameId}
            onReorderFrames={handleReorderFrames}
            onSelectFrame={setSelectedFrameId}
            roomWidth={roomSize.width}
            roomDepth={roomSize.depth}
            roomHeight={roomSize.height}
            globalDepth={buildState.globalDepth}
            onMoveFrameWall={handleMoveFrameWall}
            onPositionFrame={handlePositionFrame}
            getCanvasRef={canvasDataUrlRef}
          />
        </div>

        <div className="flex flex-col h-full overflow-hidden">
          <Card className="flex-1 flex flex-col overflow-hidden">
            <CardContent className="flex-1 flex flex-col p-4 overflow-hidden">

            {!roomSetupDone ? (
              <div className="flex flex-col h-full">
                <div className="mb-8">
                  <h2 className="text-xl font-semibold mb-1">Set up your room</h2>
                  <p className="text-sm text-muted-foreground">
                    Enter your room dimensions — the 3D view updates live as you adjust.
                  </p>
                </div>

                <div className="flex-1 space-y-8">
                  {/* Room Width */}
                  <div className="space-y-3">
                    <div className="flex justify-between items-baseline">
                      <Label className="text-sm font-medium">Room Width</Label>
                      <span className="text-sm tabular-nums">
                        <span className="font-semibold">{roomSize.width}</span>
                        <span className="text-muted-foreground"> cm</span>
                        <span className="text-muted-foreground ml-2">({(roomSize.width / 100).toFixed(1)} m)</span>
                      </span>
                    </div>
                    <Slider
                      min={200} max={800} step={10}
                      value={[roomSize.width]}
                      onValueChange={([v]) => setRoomSize(s => ({ ...s, width: v }))}
                    />
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>2 m</span><span>8 m</span>
                    </div>
                  </div>

                  {/* Room Depth */}
                  <div className="space-y-3">
                    <div className="flex justify-between items-baseline">
                      <Label className="text-sm font-medium">Room Depth</Label>
                      <span className="text-sm tabular-nums">
                        <span className="font-semibold">{roomSize.depth}</span>
                        <span className="text-muted-foreground"> cm</span>
                        <span className="text-muted-foreground ml-2">({(roomSize.depth / 100).toFixed(1)} m)</span>
                      </span>
                    </div>
                    <Slider
                      min={200} max={600} step={10}
                      value={[roomSize.depth]}
                      onValueChange={([v]) => setRoomSize(s => ({ ...s, depth: v }))}
                    />
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>2 m</span><span>6 m</span>
                    </div>
                  </div>

                  {/* Room Height */}
                  <div className="space-y-3">
                    <div className="flex justify-between items-baseline">
                      <Label className="text-sm font-medium">Ceiling Height</Label>
                      <span className="text-sm tabular-nums">
                        <span className="font-semibold">{roomSize.height}</span>
                        <span className="text-muted-foreground"> cm</span>
                        <span className="text-muted-foreground ml-2">({(roomSize.height / 100).toFixed(1)} m)</span>
                      </span>
                    </div>
                    <Slider
                      min={220} max={320} step={5}
                      value={[roomSize.height]}
                      onValueChange={([v]) => setRoomSize(s => ({ ...s, height: v }))}
                    />
                    <div className="flex justify-between text-xs text-muted-foreground">
                      <span>2.2 m</span><span>3.2 m</span>
                    </div>
                  </div>
                </div>

                <Button
                  className="w-full mt-8"
                  size="lg"
                  onClick={() => setRoomSetupDone(true)}
                >
                  Start Designing
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </div>
            ) : (
              <>
              {widthOverflow > 0 && (
                <Alert variant="destructive" className="mb-3 py-2.5">
                  <TriangleAlert className="h-4 w-4" />
                  <AlertDescription>
                    Wardrobe exceeds room width by <strong>{widthOverflow} cm</strong>
                    {" "}({frontWallWidth} cm wardrobe vs {roomSize.width} cm room).
                    Remove frames or increase room width.
                  </AlertDescription>
                </Alert>
              )}
              <Tabs value={activeTab} onValueChange={handleStepChange} className="flex-1 flex flex-col overflow-hidden">
                <TabsList className="grid w-full grid-cols-5 mb-4">
                  <TabsTrigger 
                    value="frames" 
                    className="relative"
                    data-testid="tab-frames"
                  >
                    Frames
                    {stepCounts.frames > 0 && (
                      <Badge variant="secondary" className="ml-1 h-5 min-w-5 px-1">
                        {stepCounts.frames}
                      </Badge>
                    )}
                  </TabsTrigger>
                  <TabsTrigger 
                    value="doors"
                    disabled={!canAccessStep(buildState, 'doors')}
                    className="relative"
                    data-testid="tab-doors"
                  >
                    Doors
                    {stepCounts.doors > 0 && (
                      <Badge variant="secondary" className="ml-1 h-5 min-w-5 px-1">
                        {stepCounts.doors}
                      </Badge>
                    )}
                  </TabsTrigger>
                  <TabsTrigger 
                    value="handles"
                    disabled={!canAccessStep(buildState, 'handles')}
                    className="relative"
                    data-testid="tab-handles"
                  >
                    Handles
                    {stepCounts.handles > 0 && (
                      <Badge variant="secondary" className="ml-1 h-5 min-w-5 px-1">
                        {stepCounts.handles}
                      </Badge>
                    )}
                  </TabsTrigger>
                  <TabsTrigger 
                    value="interiors"
                    disabled={!canAccessStep(buildState, 'interiors')}
                    className="relative"
                    data-testid="tab-interiors"
                  >
                    Interiors
                    {stepCounts.interiors > 0 && (
                      <Badge variant="secondary" className="ml-1 h-5 min-w-5 px-1">
                        {stepCounts.interiors}
                      </Badge>
                    )}
                  </TabsTrigger>
                  <TabsTrigger
                    value="summary"
                    disabled={buildState.frames.length === 0}
                    data-testid="tab-summary"
                  >
                    Summary
                  </TabsTrigger>
                </TabsList>

                <div className="flex-1 overflow-y-auto pr-1">
                  <TabsContent value="frames" className="mt-0">
                    <FramesPanel
                      frames={buildState.frames}
                      selectedFrameId={selectedFrameId}
                      globalHeight={buildState.globalHeight}
                      globalDepth={buildState.globalDepth}
                      onAddFrame={handleAddFrame}
                      onRemoveFrame={handleRemoveFrame}
                      onSelectFrame={setSelectedFrameId}
                      onReorderFrames={handleReorderFrames}
                      onMoveFrameWall={handleMoveFrameWall}
                      onUpdateGlobalDimensions={handleUpdateGlobalDimensions}
                      onApplyColorToAll={handleApplyColorToAll}
                      roomWidth={roomSetupDone ? roomSize.width : undefined}
                    />
                  </TabsContent>

                  <TabsContent value="doors" className="mt-0">
                    {!canAccessStep(buildState, 'doors') ? (
                      <Card>
                        <CardContent className="pt-6">
                          <div className="flex items-center gap-2 text-muted-foreground">
                            <AlertCircle className="h-5 w-5" />
                            <p>{getStepDisabledReason(buildState, 'doors')}</p>
                          </div>
                        </CardContent>
                      </Card>
                    ) : (
                      <DoorsPanel
                        frames={buildState.frames}
                        doors={buildState.doors}
                        onAddDoors={handleAddDoors}
                        onRemoveDoor={handleRemoveDoor}
                      />
                    )}
                  </TabsContent>

                  <TabsContent value="handles" className="mt-0">
                    {!canAccessStep(buildState, 'handles') ? (
                      <Card>
                        <CardContent className="pt-6">
                          <div className="flex items-center gap-2 text-muted-foreground">
                            <AlertCircle className="h-5 w-5" />
                            <p>{getStepDisabledReason(buildState, 'handles')}</p>
                          </div>
                        </CardContent>
                      </Card>
                    ) : (
                      <HandlesPanel
                        doors={buildState.doors}
                        handles={buildState.handles}
                        onAddHandle={handleAddHandle}
                        onRemoveHandle={handleRemoveHandle}
                      />
                    )}
                  </TabsContent>

                  <TabsContent value="interiors" className="mt-0">
                    {!canAccessStep(buildState, 'interiors') ? (
                      <Card>
                        <CardContent className="pt-6">
                          <div className="flex items-center gap-2 text-muted-foreground">
                            <AlertCircle className="h-5 w-5" />
                            <p>{getStepDisabledReason(buildState, 'interiors')}</p>
                          </div>
                        </CardContent>
                      </Card>
                    ) : (
                      <InteriorsPanel
                        frames={buildState.frames}
                        interiors={buildState.interiors}
                        selectedFrameId={selectedFrameId}
                        onAddInterior={handleAddInterior}
                        onRemoveInterior={handleRemoveInterior}
                        onSelectFrame={setSelectedFrameId}
                      />
                    )}
                  </TabsContent>

                  <TabsContent value="summary" className="mt-0">
                    <SummaryPanel
                      frames={buildState.frames}
                      doors={buildState.doors}
                      handles={buildState.handles}
                      interiors={buildState.interiors}
                      totalPrice={totalPrice}
                      configId={configId}
                      colors={catalog.colors}
                      catalogHandles={catalog.handles}
                      onEdit={(step) => handleStepChange(step)}
                      onAddToCart={handleAddToCart}
                      getCanvasDataUrl={() => canvasDataUrlRef.current?.() ?? undefined}
                    />
                  </TabsContent>
                </div>
              </Tabs>

              <div className="mt-4 pt-4 border-t space-y-3">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-muted-foreground">Total Width:</span>
                  <span className="font-mono font-semibold" data-testid="text-total-width">
                    {buildState.totalWidthCm} cm ({(buildState.totalWidthCm / 2.54).toFixed(1)}")
                  </span>
                </div>
                <Separator />
                <div className="flex justify-between items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleSave}
                    disabled={isSaving || buildState.frames.length === 0}
                    data-testid="button-save-design"
                  >
                    <Save className="h-4 w-4 mr-1.5" />
                    {isSaving ? "Saving…" : "Save"}
                  </Button>
                <div className="flex justify-end">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      const steps: Array<BuildStep | 'summary'> = ['frames', 'doors', 'handles', 'interiors', 'summary'];
                      const cur = activeTab === 'summary' ? 'summary' : buildState.step;
                      const next = steps[steps.indexOf(cur) + 1];
                      if (next) handleStepChange(next);
                    }}
                    disabled={buildState.frames.length === 0 || activeTab === 'summary'}
                  >
                    Next
                  </Button>
                </div>
                </div>
              </div>
              </>
            )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
