import { Canvas, useFrame } from "@react-three/fiber";
import { Stars, Sparkles, OrbitControls, Float } from "@react-three/drei";
import { Suspense, useRef, useMemo, useState } from "react";
import { Shape, Path, Group, Mesh, MathUtils } from "three";
import { SceneErrorBoundary, useCanRender3D } from "./SceneRig";

function PulseRings({ burst }: { burst: number }) {
  const ring1Ref = useRef<Mesh>(null);
  const ring2Ref = useRef<Mesh>(null);

  useFrame((state) => {
    const t = state.clock.getElapsedTime();
    const speed = 0.45 + burst * 0.9;

    if (ring1Ref.current && ring1Ref.current.material) {
      const p = (t * speed) % 1.0;
      const s = 0.55 + p * (1.7 + burst * 0.8);
      ring1Ref.current.scale.set(s, s, 1);
      const mat = ring1Ref.current.material as any;
      mat.opacity = (1.0 - p) * (0.55 + burst * 0.35);
    }

    if (ring2Ref.current && ring2Ref.current.material) {
      const p = ((t * speed) + 0.5) % 1.0;
      const s = 0.55 + p * (1.7 + burst * 0.8);
      ring2Ref.current.scale.set(s, s, 1);
      const mat = ring2Ref.current.material as any;
      mat.opacity = (1.0 - p) * (0.45 + burst * 0.35);
    }
  });

  return (
    <group position={[0, 0, 0.08]}>
      <mesh ref={ring1Ref}>
        <ringGeometry args={[0.3, 0.34, 48]} />
        <meshBasicMaterial color={burst > 0.2 ? "#22d3ee" : "#7C3AED"} transparent opacity={0.55} depthWrite={false} />
      </mesh>
      <mesh ref={ring2Ref}>
        <ringGeometry args={[0.2, 0.23, 48]} />
        <meshBasicMaterial color={burst > 0.2 ? "#a78bfa" : "#2563EB"} transparent opacity={0.45} depthWrite={false} />
      </mesh>
    </group>
  );
}

function OrbitRings({ burst }: { burst: number }) {
  const ringRef = useRef<Group>(null);
  const ringRef2 = useRef<Group>(null);
  const ringRef3 = useRef<Group>(null);

  useFrame((state, dt) => {
    const mult = 1 + burst * 3.5;
    if (ringRef.current) {
      ringRef.current.rotation.x = Math.PI / 2.6;
      ringRef.current.rotation.y += dt * 0.26 * mult;
    }
    if (ringRef2.current) {
      ringRef2.current.rotation.x = -Math.PI / 3.2;
      ringRef2.current.rotation.y -= dt * 0.2 * mult;
    }
    if (ringRef3.current) {
      ringRef3.current.rotation.z += dt * 0.14 * mult;
      ringRef3.current.rotation.x = Math.PI / 5;
    }
  });

  return (
    <group>
      {/* Outer purple ring */}
      <group ref={ringRef}>
        <mesh>
          <torusGeometry args={[2.15, 0.018, 16, 100]} />
          <meshBasicMaterial color="#a78bfa" transparent opacity={0.42} />
        </mesh>
        <mesh position={[2.15, 0, 0]}>
          <sphereGeometry args={[0.09, 16, 16]} />
          <meshBasicMaterial color="#c084fc" toneMapped={false} />
        </mesh>
        <mesh position={[-2.15, 0, 0]}>
          <octahedronGeometry args={[0.1, 0]} />
          <meshBasicMaterial color="#60a5fa" toneMapped={false} />
        </mesh>
      </group>

      {/* Cyan ring */}
      <group ref={ringRef2}>
        <mesh>
          <torusGeometry args={[2.65, 0.014, 16, 100]} />
          <meshBasicMaterial color="#06b6d4" transparent opacity={0.32} />
        </mesh>
        <mesh position={[-2.65, 0, 0]}>
          <sphereGeometry args={[0.08, 16, 16]} />
          <meshBasicMaterial color="#22d3ee" toneMapped={false} />
        </mesh>
      </group>

      {/* Soft lavender outer ring */}
      <group ref={ringRef3}>
        <mesh>
          <torusGeometry args={[3.05, 0.01, 16, 100]} />
          <meshBasicMaterial color="#818cf8" transparent opacity={0.2} />
        </mesh>
        <mesh position={[0, 3.05, 0]}>
          <sphereGeometry args={[0.06, 16, 16]} />
          <meshBasicMaterial color="#34d399" toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}

function Core({
  interactive,
  onPulse,
}: {
  interactive?: boolean;
  onPulse?: () => void;
}) {
  const groupRef = useRef<Group>(null);
  const starRef = useRef<Mesh>(null);
  const [hovered, setHovered] = useState(false);
  const burstRef = useRef(0);
  const [burstDisplay, setBurstDisplay] = useState(0);

  const triggerBurst = () => {
    burstRef.current = 1.0;
    setBurstDisplay(1.0);
    onPulse?.();
  };

  useFrame((state, dt) => {
    const t = state.clock.getElapsedTime();

    if (burstRef.current > 0) {
      burstRef.current = Math.max(0, burstRef.current - dt * 1.15);
      if (burstRef.current < 0.02 && burstDisplay !== 0) {
        setBurstDisplay(0);
      }
    }

    if (groupRef.current) {
      groupRef.current.position.y = Math.sin(t * 1.35) * 0.14;
      groupRef.current.position.x = Math.cos(t * 0.7) * 0.05;

      const targetScale = hovered ? 1.07 + burstRef.current * 0.08 : 1.0 + burstRef.current * 0.1;
      const nextScale = MathUtils.lerp(groupRef.current.scale.x, targetScale, dt * 6);
      groupRef.current.scale.setScalar(nextScale);

      if (!interactive) {
        const targetX = -state.pointer.y * 0.35;
        const targetY = state.pointer.x * 0.35 + t * 0.12;
        groupRef.current.rotation.x += (targetX - groupRef.current.rotation.x) * 0.08;
        groupRef.current.rotation.y += (targetY - groupRef.current.rotation.y) * 0.08;
      } else {
        groupRef.current.rotation.y += dt * (0.18 + burstRef.current * 2.2);
      }
    }

    if (starRef.current) {
      starRef.current.rotation.z -= dt * (0.4 + burstRef.current * 3.5);
      const s = 1.0 + Math.sin(t * 2.6) * 0.08 + burstRef.current * 0.25;
      starRef.current.scale.set(s, s, s);
    }
  });

  const { logoShape, starShape } = useMemo(() => {
    const scale = 0.032;
    const cx = 63;
    const cy = 60;

    const logo = new Shape();
    logo.moveTo((22 - cx) * scale, (cy - 14) * scale);
    logo.lineTo((22 - cx) * scale, (cy - 106) * scale);
    logo.lineTo((58 - cx) * scale, (cy - 106) * scale);
    logo.bezierCurveTo(
      (88 - cx) * scale, (cy - 106) * scale,
      (104 - cx) * scale, (cy - 87) * scale,
      (104 - cx) * scale, (cy - 60) * scale
    );
    logo.bezierCurveTo(
      (104 - cx) * scale, (cy - 33) * scale,
      (88 - cx) * scale, (cy - 14) * scale,
      (58 - cx) * scale, (cy - 14) * scale
    );
    logo.closePath();

    const hole = new Path();
    hole.moveTo((36 - cx) * scale, (cy - 28) * scale);
    hole.lineTo((36 - cx) * scale, (cy - 92) * scale);
    hole.lineTo((57 - cx) * scale, (cy - 92) * scale);
    hole.bezierCurveTo(
      (78 - cx) * scale, (cy - 92) * scale,
      (90 - cx) * scale, (cy - 78) * scale,
      (90 - cx) * scale, (cy - 60) * scale
    );
    hole.bezierCurveTo(
      (90 - cx) * scale, (cy - 42) * scale,
      (78 - cx) * scale, (cy - 28) * scale,
      (57 - cx) * scale, (cy - 28) * scale
    );
    hole.closePath();
    logo.holes.push(hole);

    const star = new Shape();
    star.moveTo(0 * scale, 15 * scale);
    star.lineTo(3.5 * scale, 2.5 * scale);
    star.lineTo(16 * scale, 0 * scale);
    star.lineTo(3.5 * scale, -2.5 * scale);
    star.lineTo(0 * scale, -15 * scale);
    star.lineTo(-3.5 * scale, -2.5 * scale);
    star.lineTo(-16 * scale, 0 * scale);
    star.lineTo(-3.5 * scale, 2.5 * scale);
    star.closePath();

    return { logoShape: logo, starShape: star };
  }, []);

  const extrudeSettings = {
    depth: 0.2,
    bevelEnabled: true,
    bevelSegments: 5,
    steps: 1,
    bevelSize: 0.035,
    bevelThickness: 0.035,
  };

  const starExtrudeSettings = {
    depth: 0.09,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.015,
    bevelThickness: 0.015,
  };

  const dotScale = 0.032;
  const d1Pos: [number, number, number] = [-35 * dotScale, -46 * dotScale, 0.08];
  const d1Size: [number, number, number] = [12 * dotScale, 12 * dotScale, 0.16];
  const d2Pos: [number, number, number] = [-21.5 * dotScale, -46.5 * dotScale, 0.08];
  const d2Size: [number, number, number] = [9 * dotScale, 9 * dotScale, 0.13];
  const d3Pos: [number, number, number] = [-10 * dotScale, -47 * dotScale, 0.08];
  const d3Size: [number, number, number] = [6 * dotScale, 6 * dotScale, 0.1];

  const emissiveStrength = hovered ? 0.55 : burstDisplay > 0 ? 0.9 : 0.28;

  return (
    <group>
      <Float speed={1.2} rotationIntensity={0.18} floatIntensity={0.35}>
        <group
          ref={groupRef}
          onPointerOver={() => {
            if (!interactive) return;
            setHovered(true);
            document.body.style.cursor = "grab";
          }}
          onPointerOut={() => {
            setHovered(false);
            document.body.style.cursor = "auto";
          }}
          onClick={() => {
            if (interactive) triggerBurst();
          }}
        >
          {/* Outer D Extruded Mesh */}
          <mesh position={[0, 0, -0.1]}>
            <extrudeGeometry args={[logoShape, extrudeSettings]} />
            <meshPhysicalMaterial
              color={burstDisplay > 0 ? "#4F46E5" : "#6D28D9"}
              emissive={hovered || burstDisplay > 0 ? "#06B6D4" : "#2563EB"}
              emissiveIntensity={emissiveStrength}
              roughness={0.12}
              metalness={0.88}
              clearcoat={1.0}
              clearcoatRoughness={0.08}
              reflectivity={0.95}
            />
          </mesh>

          {/* Central Star Sparkle */}
          <mesh ref={starRef} position={[0, 0, 0.07]}>
            <extrudeGeometry args={[starShape, starExtrudeSettings]} />
            <meshPhysicalMaterial
              color="#ffffff"
              emissive={burstDisplay > 0 ? "#22d3ee" : "#a78bfa"}
              emissiveIntensity={1.8 + burstDisplay * 1.4}
              roughness={0.08}
              metalness={0.1}
              clearcoat={1.0}
            />
          </mesh>

          <PulseRings burst={burstDisplay} />

          {[
            { pos: d1Pos, size: d1Size },
            { pos: d2Pos, size: d2Size },
            { pos: d3Pos, size: d3Size },
          ].map((dot, i) => (
            <mesh key={i} position={dot.pos}>
              <boxGeometry args={dot.size} />
              <meshPhysicalMaterial
                color="#7C3AED"
                emissive={hovered ? "#06B6D4" : "#2563EB"}
                emissiveIntensity={emissiveStrength}
                roughness={0.12}
                metalness={0.88}
                clearcoat={1.0}
              />
            </mesh>
          ))}
        </group>
      </Float>

      <OrbitRings burst={burstDisplay} />
    </group>
  );
}

export function HeroScene({
  interactive = false,
  onPulse,
}: {
  interactive?: boolean;
  onPulse?: () => void;
}) {
  const can3D = useCanRender3D();

  if (!can3D) {
    return (
      <div className="w-full h-full grid place-items-center">
        <div className="h-44 w-44 rounded-full bg-gradient-to-br from-violet-600/40 via-blue-500/30 to-cyan-400/30 blur-xl" />
      </div>
    );
  }

  return (
    <SceneErrorBoundary>
      <Canvas
        camera={{ position: [0, 0, 6.2], fov: 45 }}
        dpr={[1, 1.75]}
        gl={{ antialias: true, alpha: true }}
        className="!absolute inset-0"
        style={{
          pointerEvents: interactive ? "auto" : "none",
          touchAction: interactive ? "none" : "auto",
        }}
      >
        <Suspense fallback={null}>
          <ambientLight intensity={0.65} />
          <pointLight position={[5, 5, 5]} intensity={3.6} color="#7C3AED" />
          <pointLight position={[-5, 5, 3]} intensity={3.2} color="#2563EB" />
          <pointLight position={[0, -5, 2]} intensity={2.2} color="#06B6D4" />
          <directionalLight position={[0, 4, 3]} intensity={1.6} color="#ffffff" />

          <Core interactive={interactive} onPulse={onPulse} />

          <Sparkles count={90} scale={6.5} size={2.8} speed={0.4} color="#a78bfa" />
          <Stars radius={50} depth={50} count={1600} factor={3.5} fade speed={0.9} />

          {interactive && (
            <OrbitControls
              enableZoom={false}
              enablePan={false}
              rotateSpeed={0.7}
              dampingFactor={0.08}
              enableDamping
            />
          )}
        </Suspense>
      </Canvas>
    </SceneErrorBoundary>
  );
}
