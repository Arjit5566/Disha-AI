import { Canvas, useFrame } from "@react-three/fiber";
import { Sparkles, Stars, Float, Torus, Icosahedron } from "@react-three/drei";
import { Suspense, useRef } from "react";
import * as THREE from "three";
import { FixedSceneShell, ScrollParallaxRig } from "./SceneRig";

const COUNTRY_COLORS: Record<string, string> = {
  in: "#7C3AED",
  us: "#2563EB",
  gb: "#06B6D4",
  ca: "#EC4899",
  de: "#F59E0B",
  sg: "#10B981",
  au: "#6366F1",
};

function HolographicCareerGlobe({
  accentColor,
  isSearching,
}: {
  accentColor: string;
  isSearching: boolean;
}) {
  const globeRef = useRef<THREE.Group>(null);
  const ring1Ref = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);

  useFrame((_, dt) => {
    const speed = isSearching ? 1.8 : 0.25;
    if (globeRef.current) {
      globeRef.current.rotation.y += dt * speed;
      globeRef.current.rotation.x = Math.sin(Date.now() * 0.0004) * 0.15;
    }
    if (ring1Ref.current) {
      ring1Ref.current.rotation.z += dt * speed * 0.8;
    }
    if (ring2Ref.current) {
      ring2Ref.current.rotation.z -= dt * speed * 0.6;
    }
  });

  return (
    <Float speed={1.4} rotationIntensity={0.25} floatIntensity={0.6}>
      <group ref={globeRef} position={[0, 0.4, -3.5]}>
        {/* Outer wireframe career globe */}
        <Icosahedron args={[2.1, 2]}>
          <meshStandardMaterial
            color={accentColor}
            wireframe
            transparent
            opacity={0.22}
            emissive={accentColor}
            emissiveIntensity={0.45}
          />
        </Icosahedron>

        {/* Inner glowing core */}
        <Icosahedron args={[1.35, 1]}>
          <meshPhysicalMaterial
            color={accentColor}
            roughness={0.15}
            metalness={0.85}
            transparent
            opacity={0.14}
            clearcoat={1}
          />
        </Icosahedron>

        {/* Orbital Ring 1 */}
        <Torus ref={ring1Ref} args={[2.8, 0.018, 16, 100]} rotation={[Math.PI / 3, 0.3, 0]}>
          <meshBasicMaterial color={accentColor} transparent opacity={0.35} />
        </Torus>

        {/* Orbital Ring 2 */}
        <Torus ref={ring2Ref} args={[3.2, 0.014, 16, 100]} rotation={[-Math.PI / 3.5, -0.4, 0]}>
          <meshBasicMaterial color="#06B6D4" transparent opacity={0.28} />
        </Torus>
      </group>
    </Float>
  );
}

function FloatingBuildingBlock({
  position,
  color,
  scale,
}: {
  position: [number, number, number];
  color: string;
  scale: [number, number, number];
}) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame((state, dt) => {
    if (ref.current) {
      ref.current.rotation.y += dt * 0.22;
      ref.current.rotation.x = Math.sin(state.clock.getElapsedTime() * 0.5 + position[0]) * 0.12;
    }
  });

  return (
    <Float speed={1.7} rotationIntensity={0.45} floatIntensity={1.1}>
      <mesh ref={ref} position={position} scale={scale}>
        <boxGeometry args={[1, 1, 1]} />
        <meshPhysicalMaterial
          color={color}
          roughness={0.18}
          metalness={0.82}
          clearcoat={1}
          clearcoatRoughness={0.15}
          transparent
          opacity={0.55}
        />
      </mesh>
    </Float>
  );
}

function FloatingCrystal({
  position,
  color,
}: {
  position: [number, number, number];
  color: string;
}) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame((_, dt) => {
    if (ref.current) {
      ref.current.rotation.y -= dt * 0.35;
      ref.current.rotation.z += dt * 0.15;
    }
  });

  return (
    <Float speed={2} rotationIntensity={0.6} floatIntensity={1.3}>
      <mesh ref={ref} position={position}>
        <octahedronGeometry args={[0.48, 0]} />
        <meshPhysicalMaterial
          color={color}
          roughness={0.1}
          metalness={0.9}
          transparent
          opacity={0.6}
        />
      </mesh>
    </Float>
  );
}

export function ExplorerScene({
  country = "in",
  isSearching = false,
}: {
  country?: string;
  isSearching?: boolean;
}) {
  const accentColor = COUNTRY_COLORS[country.toLowerCase()] || "#7C3AED";

  return (
    <FixedSceneShell>
      <Canvas
        camera={{ position: [0, 0, 6.5], fov: 55 }}
        dpr={[1, 1.5]}
        gl={{ antialias: true, alpha: true }}
        className="w-full h-full pointer-events-none"
        style={{ pointerEvents: "none", touchAction: "auto" }}
      >
        <Suspense fallback={null}>
          <ScrollParallaxRig mouseStrength={0.65} scrollStrength={1.35} lookAtZ={-2} />
          <ambientLight intensity={0.55} />
          <pointLight position={[6, 6, 6]} intensity={2} color={accentColor} />
          <pointLight position={[-6, -4, -4]} intensity={1.4} color="#2563EB" />
          <pointLight position={[0, -5, 3]} intensity={1} color="#06B6D4" />

          <HolographicCareerGlobe accentColor={accentColor} isSearching={isSearching} />

          {/* Floating 3D corporate & tech monoliths */}
          <FloatingBuildingBlock position={[4.2, 1.7, -2.2]} color={accentColor} scale={[0.75, 1.7, 0.75]} />
          <FloatingBuildingBlock position={[-4.4, -0.8, -1.8]} color="#2563EB" scale={[0.65, 1.4, 0.65]} />
          <FloatingBuildingBlock position={[3.6, -2.2, -1.5]} color="#06B6D4" scale={[0.8, 1.1, 0.8]} />
          <FloatingBuildingBlock position={[-3.6, 2.1, -2.8]} color="#EC4899" scale={[0.55, 1.3, 0.55]} />

          {/* Floating crystals */}
          <FloatingCrystal position={[-2.4, -2.1, -0.8]} color="#06B6D4" />
          <FloatingCrystal position={[2.6, 2.3, -1.2]} color="#A78BFA" />

          <Sparkles count={65} scale={10} size={2.6} speed={isSearching ? 1.2 : 0.35} color="#a78bfa" />
          <Stars radius={55} depth={35} count={500} factor={2.8} fade speed={0.5} />
        </Suspense>
      </Canvas>
    </FixedSceneShell>
  );
}
