import React, { useEffect, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  return reduced;
}

export function useCanRender3D(): boolean {
  const [supported, setSupported] = useState(true);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const canvas = document.createElement("canvas");
      const gl =
        canvas.getContext("webgl2") ||
        canvas.getContext("webgl") ||
        canvas.getContext("experimental-webgl");
      if (!gl) setSupported(false);
    } catch {
      setSupported(false);
    }
  }, []);

  return supported;
}

interface SceneErrorBoundaryState {
  hasError: boolean;
}

export class SceneErrorBoundary extends React.Component<
  { children: React.ReactNode; fallback?: React.ReactNode },
  SceneErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode; fallback?: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): SceneErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: unknown) {
    console.warn("[3D Scene] WebGL fallback activated:", error);
  }

  render() {
    if (this.state.hasError) {
      return (
        this.props.fallback ?? (
          <div
            className="fixed inset-0 -z-10 pointer-events-none"
            style={{
              background:
                "radial-gradient(ellipse at 20% 20%, rgba(124,58,237,0.16), transparent 55%), radial-gradient(ellipse at 80% 70%, rgba(6,182,212,0.12), transparent 55%)",
            }}
          />
        )
      );
    }
    return this.props.children;
  }
}

/**
 * Smoothly moves the Three.js camera with both mouse position (parallax)
 * and page scroll depth (scroll-responsive 3D perspective).
 */
export function ScrollParallaxRig({
  mouseStrength = 0.55,
  scrollStrength = 1.4,
  lookAtZ = -2,
}: {
  mouseStrength?: number;
  scrollStrength?: number;
  lookAtZ?: number;
}) {
  const { camera } = useThree();
  const mouse = useRef({ x: 0, y: 0 });
  const scrollProgress = useRef(0);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      mouse.current.x = (e.clientX / window.innerWidth - 0.5) * 2;
      mouse.current.y = -(e.clientY / window.innerHeight - 0.5) * 2;
    };
    const onScroll = () => {
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      scrollProgress.current = Math.min(1, Math.max(0, window.scrollY / maxScroll));
    };

    onScroll();
    window.addEventListener("mousemove", onMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  useFrame((_, dt) => {
    const targetX = mouse.current.x * mouseStrength;
    const targetY =
      mouse.current.y * mouseStrength * 0.7 - scrollProgress.current * scrollStrength;
    camera.position.x = THREE.MathUtils.lerp(camera.position.x, targetX, dt * 2.5);
    camera.position.y = THREE.MathUtils.lerp(camera.position.y, targetY, dt * 2.5);
    camera.lookAt(0, -scrollProgress.current * (scrollStrength * 0.4), lookAtZ);
  });

  return null;
}

/**
 * Shared non-blocking background shell for fixed 3D scenes with graceful
 * reduced-motion and WebGL fallbacks.
 */
export function FixedSceneShell({ children }: { children: React.ReactNode }) {
  const reduced = usePrefersReducedMotion();
  const can3D = useCanRender3D();

  if (reduced || !can3D) {
    return (
      <div
        className="fixed inset-0 -z-10 pointer-events-none"
        aria-hidden="true"
        style={{
          background:
            "radial-gradient(ellipse at 18% 18%, rgba(124,58,237,0.14), transparent 55%), radial-gradient(ellipse at 82% 72%, rgba(6,182,212,0.10), transparent 55%)",
        }}
      />
    );
  }

  return (
    <SceneErrorBoundary>
      <div
        className="fixed inset-0 -z-10 pointer-events-none overflow-hidden select-none"
        style={{ pointerEvents: "none", touchAction: "auto" }}
        aria-hidden="true"
      >
        {children}
      </div>
    </SceneErrorBoundary>
  );
}
