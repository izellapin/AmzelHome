import { useState, useMemo } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { AlertCircle } from "lucide-react";
import Scene3D from "./Scene3D";
import FramesPanel from "./FramesPanel";
import DoorsPanel from "./DoorsPanel";
import HandlesPanel from "./HandlesPanel";
import InteriorsPanel from "./InteriorsPanel";
import type { BuildState, Frame, Door, Handle, InteriorItem, BuildStep, ConfiguredProduct, WardrobeConfiguration } from "@shared/schema";
import { canAccessStep, getStepDisabledReason, calculateTotalWidth, removeFrameCascade } from "@shared/buildState";
import { calculateTotalPrice } from "@shared/pricing";

interface PaxConfiguratorProps {
  onAddToCart?: (config: Omit<ConfiguredProduct, 'id'>) => void;
}

export default function PaxConfigurator({ onAddToCart }: PaxConfiguratorProps) {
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

  const [selectedFrameId, setSelectedFrameId] = useState<string | undefined>();
  const [selectedDoorId, setSelectedDoorId] = useState<string | undefined>();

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
        height: newHeight,
        depth: newDepth,
      }));

      return {
        ...prev,
        globalHeight: newHeight as any,
        globalDepth: newDepth as any,
        frames: updatedFrames,
      };
    });
  };

  const handleAddFrame = (frame: Omit<Frame, 'id'>) => {
    const id = `frame-${Date.now()}`;
    
    // Calculate next available position
    const x = calculateTotalWidth(buildState.frames);
    
    // Use global height/depth, but width comes from frame parameter
    const newFrame: Frame = {
      ...frame,
      id,
      x,
      height: buildState.globalHeight,
      depth: buildState.globalDepth,
    } as Frame;

    setBuildState(prev => {
      const newFrames = [...prev.frames, newFrame];
      return {
        ...prev,
        frames: newFrames,
        totalWidthCm: calculateTotalWidth(newFrames),
      };
    });
    setSelectedFrameId(id);
  };

  const handleRemoveFrame = (frameId: string) => {
    const updatedState = removeFrameCascade(buildState, frameId);
    let minX = 0;
    let currentX = 0;
    
    // First pass: calculate positions
    const tempFrames = updatedState.frames.map(f => {
      const x = currentX;
      currentX += f.width;
      return { ...f, x };
    });
    
    // Check for left corners and adjust if needed
    for (const frame of tempFrames) {
      if (frame.type === 'corner' && (frame as any).orientation === 'left') {
        const leftEdge = frame.x - frame.depth;
        if (leftEdge < minX) {
          minX = leftEdge;
        }
      }
    }
    
    // Second pass: adjust all X positions if there's a left corner
    const reorderedFrames = tempFrames.map(f => ({
      ...f,
      x: f.x - minX
    }));
    
    setBuildState({
      ...updatedState,
      frames: reorderedFrames,
      totalWidthCm: calculateTotalWidth(reorderedFrames),
    });
    
    if (selectedFrameId === frameId) {
      setSelectedFrameId(undefined);
    }
  };

  const handleReorderFrames = (frameIds: string[]) => {
    // Reorder frames based on the new order
    const frameMap = new Map(buildState.frames.map(f => [f.id, f]));
    const reorderedFrames = frameIds.map(id => frameMap.get(id)!).filter(Boolean);
    
    // Recalculate X positions accounting for left corner frames extending into negative space
    let minX = 0;
    let currentX = 0;
    
    // First pass: calculate positions and find minimum X
    const tempFrames = reorderedFrames.map(f => {
      const x = currentX;
      currentX += f.width;
      return { ...f, x };
    });
    
    // Check for left corners and adjust if needed
    for (const frame of tempFrames) {
      if (frame.type === 'corner' && (frame as any).orientation === 'left') {
        const leftEdge = frame.x - frame.depth;
        if (leftEdge < minX) {
          minX = leftEdge;
        }
      }
    }
    
    // Second pass: adjust all X positions if there's a left corner
    const framesWithNewPositions = tempFrames.map(f => ({
      ...f,
      x: f.x - minX
    }));
    
    setBuildState(prev => ({
      ...prev,
      frames: framesWithNewPositions,
      totalWidthCm: calculateTotalWidth(framesWithNewPositions),
    }));
  };

  const handleAddDoor = (door: Omit<Door, 'id'>) => {
    const id = `door-${Date.now()}`;
    setBuildState(prev => ({
      ...prev,
      doors: [...prev.doors, { ...door, id }],
    }));
  };

  const handleRemoveDoor = (doorId: string) => {
    setBuildState(prev => ({
      ...prev,
      doors: prev.doors.filter(d => d.id !== doorId),
      handles: prev.handles.filter(h => h.doorId !== doorId),
    }));
    
    if (selectedDoorId === doorId) {
      setSelectedDoorId(undefined);
    }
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

  const handleStepChange = (step: string) => {
    if (canAccessStep(buildState, step as BuildStep)) {
      setBuildState(prev => ({ ...prev, step: step as BuildStep }));
    }
  };

  const totalPrice = useMemo(() => {
    return calculateTotalPrice(
      buildState.frames,
      buildState.doors,
      buildState.handles,
      buildState.interiors
    );
  }, [buildState.frames, buildState.doors, buildState.handles, buildState.interiors]);

  const handleAddToCart = () => {
    const configuration: WardrobeConfiguration = {
      buildState,
    };
    
    onAddToCart?.({
      productType: 'wardrobe',
      configuration,
      basePrice: totalPrice,
      totalPrice,
    });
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
            selectedFrameId={selectedFrameId}
            onReorderFrames={handleReorderFrames}
            onSelectFrame={setSelectedFrameId}
          />
        </div>

        <div className="flex flex-col h-full overflow-hidden">
          <Card className="flex-1 flex flex-col overflow-hidden">
            <CardContent className="flex-1 flex flex-col p-4 overflow-hidden">
              <Tabs value={buildState.step} onValueChange={handleStepChange} className="flex-1 flex flex-col overflow-hidden">
                <TabsList className="grid w-full grid-cols-4 mb-4">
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
                      onUpdateGlobalDimensions={handleUpdateGlobalDimensions}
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
                        selectedDoorId={selectedDoorId}
                        onAddDoor={handleAddDoor}
                        onRemoveDoor={handleRemoveDoor}
                        onSelectDoor={setSelectedDoorId}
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
                <div className="flex justify-between items-center text-lg font-bold">
                  <span>Total Price:</span>
                  <span data-testid="text-total-price">${totalPrice}</span>
                </div>
                <Button 
                  className="w-full" 
                  size="lg"
                  onClick={handleAddToCart}
                  disabled={buildState.frames.length === 0}
                  data-testid="button-add-to-cart"
                >
                  Add to Cart
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
