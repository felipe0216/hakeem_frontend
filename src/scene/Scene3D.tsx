import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { Ribbon, type RibbonShape } from './Ribbon';
import { Waves } from './Waves';

export interface SceneProps {
  /** "hero" shows the artwork to one side; "chat" centres and recedes it. */
  mode: 'hero' | 'chat';
  /** True while the agent is working. */
  thinking: boolean;
  /** Mirrors the artwork for right-to-left layouts. */
  rtl: boolean;
  /** Called if the graphics context is lost, so the caller can show the static artwork. */
  onContextLost: () => void;
}

const TOP_BAR: RibbonShape = {
  points: [
    [5.6, 2.1, -0.4],
    [3.4, 2.95, 0.3],
    [1.5, 2.8, 0.25],
    [-0.1, 2.25, 0],
    [-1.4, 1.5, -0.2],
  ],
  width: (u) => 0.62 * Math.pow(1 - u, 0.55) + 0.02,
  twist: (u) => 0.5 - u * 0.9,
  phase: 0,
};

const DIAGONAL: RibbonShape = {
  points: [
    [2.5, 2.45, -0.35],
    [1.3, 0.9, 0.25],
    [-0.1, -0.9, 0.45],
    [-1.7, -2.7, 0.2],
    [-3.4, -4.8, 0],
  ],
  width: (u) => 0.3 + u * 0.95,
  twist: (u) => 1.0 - u * 1.1,
  phase: 1.7,
};

function Contents({ mode, thinking, rtl }: Omit<SceneProps, 'onContextLost'>) {
  const group = useRef<THREE.Group>(null);
  const energy = useRef(0);
  const pointer = useRef({ x: 100, z: 100, strength: 0 });
  const pointerTarget = useRef({ x: 0, y: 0, active: false });
  const viewport = useThree((state) => state.viewport);

  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      pointerTarget.current.x = (event.clientX / window.innerWidth) * 2 - 1;
      pointerTarget.current.y = -((event.clientY / window.innerHeight) * 2 - 1);
      pointerTarget.current.active = true;
    };
    const onLeave = () => {
      pointerTarget.current.active = false;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave);
    return () => {
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  useFrame((_, delta) => {
    const step = 1 - Math.exp(-Math.min(delta, 0.1) * 3);
    energy.current += ((thinking ? 1 : 0) - energy.current) * step;

    const narrow = viewport.aspect < 1;
    const direction = rtl ? -1 : 1;
    const targetX = narrow ? 0 : viewport.width * (mode === 'hero' ? 0.2 : 0.3) * direction;
    const targetY = narrow ? -viewport.height * (mode === 'hero' ? 0.3 : 0.1) : 0;
    const targetZ = mode === 'hero' ? 0 : -5;
    const targetScale = narrow ? 0.5 : 0.9;

    const node = group.current;
    if (node) {
      const parallaxX = pointerTarget.current.active ? pointerTarget.current.x * 0.18 : 0;
      const parallaxY = pointerTarget.current.active ? pointerTarget.current.y * 0.1 : 0;
      node.position.x += (targetX + parallaxX - node.position.x) * step;
      node.position.y += (targetY + parallaxY - node.position.y) * step;
      node.position.z += (targetZ - node.position.z) * step;
      const scale = node.scale.y + (targetScale - node.scale.y) * step;
      node.scale.set(scale * direction, scale, scale);
      node.rotation.y += (pointerTarget.current.x * 0.06 * direction - node.rotation.y) * step;

      // Pointer position in the wave field's own space (the field sits low and far).
      const localX =
        ((pointerTarget.current.x * viewport.width) / 2 - node.position.x) / (scale * direction);
      pointer.current.x = localX;
      pointer.current.z = -2 + pointerTarget.current.y * 2.5;
      const targetStrength = pointerTarget.current.active ? 1 : 0;
      pointer.current.strength += (targetStrength - pointer.current.strength) * step;
    }
  });

  return (
    <>
      <ambientLight intensity={0.85} />
      <directionalLight position={[-3, 5, 6]} intensity={2.4} />
      <pointLight position={[3, -1, 4]} intensity={14} color="#ff5c85" />
      <group ref={group}>
        <Ribbon shape={TOP_BAR} energy={energy} />
        <Ribbon shape={DIAGONAL} energy={energy} />
        <group position={[0, -2.1, 0]}>
          <Waves energy={energy} pointer={pointer} />
        </group>
      </group>
    </>
  );
}

/** The animated artwork. Loaded lazily; see SceneLayer for the static fallback. */
export default function Scene3D({ onContextLost, ...props }: SceneProps) {
  return (
    <Canvas
      dpr={[1, 1.75]}
      camera={{ position: [0, 0, 10], fov: 40 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener('webglcontextlost', onContextLost, { once: true });
      }}
      aria-hidden
    >
      <Contents {...props} />
    </Canvas>
  );
}
