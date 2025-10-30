export function SceneLighting() {
  return (
    <>
      <hemisphereLight
        args={['#ffffff', '#8d8d8d', 0.4]}
        position={[0, 50, 0]}
      />

      <directionalLight
        position={[200, 300, 150]}
        intensity={1.2}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-300}
        shadow-camera-right={300}
        shadow-camera-top={300}
        shadow-camera-bottom={-300}
        shadow-camera-near={0.5}
        shadow-camera-far={1000}
        shadow-radius={4}
        shadow-bias={-0.0001}
        color="#ffffff"
      />

      <ambientLight intensity={0.3} color="#f5f5f5" />

      <pointLight
        position={[0, 20, 100]}
        intensity={0.2}
        distance={400}
        decay={2}
        color="#ffeedd"
      />
    </>
  );
}
