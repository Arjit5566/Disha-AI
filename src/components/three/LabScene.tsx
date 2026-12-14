import { Canvas, useFrame } from "@react-three/fiber";
import { Sparkles, Stars, Float, Torus } from "@react-three/drei";
import { Suspense, useRef } from "react";
import type { Mesh, Group } from "three";
import { FixedSceneShell, ScrollParallaxRig } from "./SceneRig";

function RotatingCube({ position, size, color }: { position: [number, number, number]; size: number; color: string }) {
  const ref = useRef<Group>(null);
  useFrame((_, dt) => {
    if (ref.current) {
      ref.current.rotation.x += dt * 0.28;
      ref.current.rotation.y += dt * 0.22;
    }
  });

  return (
    <Float speed={1.9} rotationIntensity={0.55} floatIntensity={1.15}>
      <group ref={ref} position={position}>
        <mesh>
          <boxGeometry args={[size, size, size]} />
          <meshStandardMaterial color={color} wireframe transparent opacity={0.35} emissive={color} emissiveIntensity={0.3} />
        </mesh>
        <mesh>
          <boxGeometry args={[size * 0.52, size * 0.52, size * 0.52]} />
          <meshPhysicalMaterial color={color} roughness={0.18} metalness={0.85} clearcoat={1} transparent opacity={0.42} />
        </mesh>
      </group>
    </Float>
  );
}

function CircuitRings() {
  const ref = useRef<Mesh>(null);
  useFrame((_, dt) => {
    if (ref.current) {
      ref.current.rotation.z += dt * 0.16;
    }
  });

  return (
    <group position={[0, 0, -2.5]}>
      <Torus ref={ref} args={[3.3, 0.018, 16, 100]} rotation={[Math.PI / 2.8, 0.25, 0]}>
        <meshBasicMaterial color="#06B6D4" transparent opacity={0.25} />
      </Torus>
      <Torus args={[2.6, 0.014, 16, 100]} rotation={[-Math.PI / 3.4, -0.2, 0]}>
        <meshBasicMaterial color="#8B5CF6" transparent opacity={0.2} />
      </Torus>
    </group>
  );
}

function ParticleStream() {
  const ref = useRef<Group>(null);
  useFrame((state) => {
    if (ref.current) {
      ref.current.rotation.y = state.clock.getElapsedTime() * 0.09;
    }
  });

  return (
    <group ref={ref}>
      <Sparkles count={75} scale={9} size={2.8} speed={0.5} color="#06B6D4" />
    </group>
  );
}

export function LabScene() {
  return (
    <FixedSceneShell>
      <Canvas
        camera={{ position: [0, 0, 5.8], fov: 56 }}
        dpr={[1, 1.5]}
        gl={{ antialias: true, alpha: true }}
        className="w-full h-full pointer-events-none"
        style={{ pointerEvents: "none", touchAction: "auto" }}
      >
        <Suspense fallback={null}>
          <ScrollParallaxRig mouseStrength={0.55} scrollStrength={1.2} />
          <ambientLight intensity={0.55} />
          <pointLight position={[5, 5, 5]} intensity={1.8} color="#06B6D4" />
          <pointLight position={[-5, -5, -5]} intensity={1.4} color="#8B5CF6" />

          <RotatingCube position={[-3.1, 1.5, -2]} size={1.15} color="#06B6D4" />
          <RotatingCube position={[3.3, -1, -1.5]} size={1.35} color="#8B5CF6" />
          <RotatingCube position={[-1.9, -2.1, -1.2]} size={0.8} color="#EC4899" />

          <CircuitRings />
          <ParticleStream />
          <Stars radius={50} depth={40} count={500} factor={3} fade speed={0.5} />
        </Suspense>
      </Canvas>
    </FixedSceneShell>
  );
}
