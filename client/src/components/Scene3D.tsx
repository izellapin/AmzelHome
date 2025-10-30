import { Canvas } from "@react-three/fiber";
import { OrbitControls, Environment } from "@react-three/drei";
import { EffectComposer, SSAO, Bloom } from "@react-three/postprocessing";
import { ACESFilmicToneMapping, PCFSoftShadowMap } from "three";
import type { Frame, InteriorItem, Door } from "@shared/schema";
import { FrameObjects } from "./scene/FrameObjects";
import { SceneLighting } from "./scene/SceneLighting";
import { SceneEnvironment } from "./scene/SceneEnvironment";
import { CameraRig } from "./scene/CameraRig";
import { Suspense } from "react";

interface Scene3DProps {
  frames: Frame[];
  interiors: InteriorItem[];
  doors: Door[];
  selectedFrameId?: string;
}

export default function Scene3D({ frames, interiors, doors, selectedFrameId }: Scene3DProps) {
  const totalWidth = frames.reduce((sum, f) => {
    return sum + (f.type === 'regular' ? f.width : f.depth);
  }, 0);

  const maxHeight = frames.length > 0 
    ? Math.max(...frames.map(f => f.height))
    : 236;

  return (
    <div className="w-full h-full bg-muted/20 rounded-lg" data-testid="scene-3d">
      <Canvas
        shadows="soft"
        gl={{
          antialias: true,
          toneMapping: ACESFilmicToneMapping,
          toneMappingExposure: 1.0,
        }}
        camera={{
          position: [totalWidth / 2 || 100, maxHeight * 0.8, totalWidth * 1.5 || 300],
          fov: 45,
          near: 1,
          far: 2000,
        }}
      >
        <Suspense fallback={null}>
          <SceneLighting />
          
          <SceneEnvironment />
          
          <FrameObjects 
            frames={frames}
            interiors={interiors}
            doors={doors}
            selectedFrameId={selectedFrameId}
          />

          <CameraRig 
            totalWidth={totalWidth}
            maxHeight={maxHeight}
            selectedFrameId={selectedFrameId}
            frames={frames}
          />

          <OrbitControls
            enableDamping
            dampingFactor={0.05}
            minPolarAngle={Math.PI / 6}
            maxPolarAngle={Math.PI / 2.2}
            minAzimuthAngle={-Math.PI / 3}
            maxAzimuthAngle={Math.PI / 3}
            enablePan={true}
            panSpeed={0.5}
            zoomSpeed={0.8}
            target={[totalWidth / 2 || 50, maxHeight / 2 || 118, 0]}
          />

          <Environment preset="apartment" />

          <EffectComposer multisampling={4}>
            <SSAO
              samples={16}
              radius={0.5}
              intensity={30}
              luminanceInfluence={0.6}
            />
            <Bloom
              intensity={0.3}
              luminanceThreshold={0.9}
              luminanceSmoothing={0.9}
              mipmapBlur
            />
          </EffectComposer>
        </Suspense>
      </Canvas>
    </div>
  );
}
