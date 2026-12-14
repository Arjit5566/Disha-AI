import { Canvas, useFrame } from "@react-three/fiber";
import { Sparkles, Stars, Float, Torus, Icosahedron } from "@react-three/drei";
import { Suspense, useRef } from "react";
import type { Mesh, Group } from "three";
import { FixedSceneShell, ScrollParallaxRig } from "./SceneRig";

function FloatingBook({ position, color }: { position: [number, number, number]; color: string }) {
  const meshRef = useRef<Group>(null);
  useFrame((state) => {
    if (meshRef.current) {
      meshRef.current.rotation.x = Math.sin(state.clock.getElapsedTime() * 0.3 + position[0]) * 0.25;
      meshRef.current.rotation.y = state.clock.getElapsedTime() * 0.22;
    }
  });

  return (
    <Float speed={1.6} rotationIntensity={0.45} floatIntensity={1.0}>
      <group ref={meshRef} position={position}>
        {/* Cover */}
        <mesh>
          <boxGeometry args={[1, 1.32, 0.24]} />
          <meshPhysicalMaterial color={color} roughness={0.22} metalness={0.55} clearcoat={0.9} transparent opacity={0.78} />
        </mesh>
        {/* Pages inset */}
        <mesh position={[0.04, 0, 0]}>
          <boxGeometry args={[0.92, 1.24, 0.18]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.7} transparent opacity={0.75} />
        </mesh>
      </group>
    </Float>
  );
}

function FloatingKnowledgeGem({ position, color }: { position: [number, number, number]; color: string }) {
  const ref = useRef<Mesh>(null);
  useFrame((_, dt) => {
    if (ref.current) {
      ref.current.rotation.y += dt * 0.4;
      ref.current.rotation.z -= dt * 0.18;
    }
  });
  return (
    <Float speed={2.1} rotationIntensity={0.6} floatIntensity={1.2}>
      <Icosahedron ref={ref} args={[0.42, 0]} position={position}>
        <meshPhysicalMaterial color={color} roughness={0.1} metalness={0.88} clearcoat={1} transparent opacity={0.6} />
      </Icosahedron>
    </Float>
  );
}

function OrbitingKnowledgeRings() {
  const groupRef = useRef<Group>(null);
  useFrame((state) => {
    if (groupRef.current) {
      groupRef.current.rotation.y = -state.clock.getElapsedTime() * 0.12;
    }
  });

  return (
    <group ref={groupRef} position={[0, 0, -2]}>
      <Torus args={[3.2, 0.02, 16, 100]} rotation={[Math.PI / 2.5, 0.2, 0]}>
        <meshBasicMaterial color="#a78bfa" transparent opacity={0.24} />
      </Torus>
      <Torus args={[3.8, 0.015, 16, 100]} rotation={[-Math.PI / 3.2, -0.3, 0]}>
        <meshBasicMaterial color="#06B6D4" transparent opacity={0.18} />
      </Torus>
    </group>
  );
}

export function QuizScene() {
  return (
    <FixedSceneShell>
      <Canvas
        camera={{ position: [0, 0, 6.2], fov: 56 }}
        dpr={[1, 1.5]}
        gl={{ antialias: true, alpha: true }}
        className="w-full h-full pointer-events-none"
        style={{ pointerEvents: "none", touchAction: "auto" }}
      >
        <Suspense fallback={null}>
          <ScrollParallaxRig mouseStrength={0.5} scrollStrength={1.2} />
          <ambientLight intensity={0.55} />
          <pointLight position={[10, 10, 10]} intensity={1.8} color="#8B5CF6" />
          <pointLight position={[-10, -10, -10]} intensity={1.2} color="#06B6D4" />

          <FloatingBook position={[3.4, 1.6, -2.2]} color="#7C3AED" />
          <FloatingBook position={[-3.6, -0.9, -1.5]} color="#06B6D4" />
          <FloatingBook position={[2.2, -2.1, -1.2]} color="#EC4899" />

          <FloatingKnowledgeGem position={[-2.6, 1.8, -1.6]} color="#60A5FA" />
          <FloatingKnowledgeGem position={[0.4, 2.3, -2.8]} color="#A78BFA" />

          <OrbitingKnowledgeRings />
          <Sparkles count={60} scale={8} size={2.5} speed={0.4} color="#a78bfa" />
          <Stars radius={50} depth={40} count={600} factor={3.5} fade speed={0.5} />
        </Suspense>
      </Canvas>
    </FixedSceneShell>
  );
}
