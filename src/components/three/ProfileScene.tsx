import { Canvas, useFrame } from "@react-three/fiber";
import { Sparkles, Stars, Float, Torus, Icosahedron } from "@react-three/drei";
import { Suspense, useRef } from "react";
import * as THREE from "three";
import { FixedSceneShell, ScrollParallaxRig } from "./SceneRig";

function FloatingBadgeShape({ position, color }: { position: [number, number, number]; color: string }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame((_, dt) => {
    if (ref.current) {
      ref.current.rotation.y += dt * 0.28;
      ref.current.rotation.z += dt * 0.12;
    }
  });

  return (
    <Float speed={1.8} rotationIntensity={0.5} floatIntensity={1.1}>
      <mesh ref={ref} position={position}>
        <octahedronGeometry args={[0.58, 0]} />
        <meshPhysicalMaterial
          color={color}
          roughness={0.15}
          metalness={0.85}
          clearcoat={1}
          transparent
          opacity={0.62}
        />
      </mesh>
    </Float>
  );
}

function HolographicProfileCore() {
  const groupRef = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += dt * 0.2;
      groupRef.current.rotation.x += dt * 0.08;
    }
  });

  return (
    <Float speed={1.2} rotationIntensity={0.25} floatIntensity={0.5}>
      <group ref={groupRef} position={[0, 0.2, -3.5]}>
        <Icosahedron args={[1.9, 1]}>
          <meshStandardMaterial color="#8B5CF6" wireframe transparent opacity={0.18} emissive="#8B5CF6" emissiveIntensity={0.35} />
        </Icosahedron>
        <Torus args={[2.6, 0.016, 16, 100]} rotation={[Math.PI / 3, 0.4, 0]}>
          <meshBasicMaterial color="#06B6D4" transparent opacity={0.28} />
        </Torus>
        <Torus args={[3.0, 0.012, 16, 100]} rotation={[-Math.PI / 3, -0.3, 0]}>
          <meshBasicMaterial color="#eab308" transparent opacity={0.2} />
        </Torus>
      </group>
    </Float>
  );
}

export function ProfileScene() {
  return (
    <FixedSceneShell>
      <Canvas
        camera={{ position: [0, 0, 5.5], fov: 58 }}
        dpr={[1, 1.5]}
        gl={{ antialias: true, alpha: true }}
        className="w-full h-full pointer-events-none"
        style={{ pointerEvents: "none", touchAction: "auto" }}
      >
        <Suspense fallback={null}>
          <ScrollParallaxRig mouseStrength={0.55} scrollStrength={1.2} />
          <ambientLight intensity={0.55} />
          <pointLight position={[5, 5, 5]} intensity={1.8} color="#8B5CF6" />
          <pointLight position={[-5, -5, -5]} intensity={1.2} color="#06B6D4" />

          <HolographicProfileCore />
          <FloatingBadgeShape position={[3.2, 1.8, -1.8]} color="#eab308" />
          <FloatingBadgeShape position={[-3.5, 1.1, -1.2]} color="#8B5CF6" />
          <FloatingBadgeShape position={[2.4, -2.1, -0.8]} color="#06B6D4" />
          <FloatingBadgeShape position={[-2.6, -1.9, -1.5]} color="#EC4899" />

          <Sparkles count={55} scale={8} size={2.8} speed={0.4} color="#eab308" />
          <Stars radius={50} depth={35} count={500} factor={3} fade speed={0.6} />
        </Suspense>
      </Canvas>
    </FixedSceneShell>
  );
}
