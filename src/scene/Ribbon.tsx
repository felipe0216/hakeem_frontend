import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';

const LENGTH_SEGMENTS = 160;
const WIDTH_SEGMENTS = 12;
const Z_AXIS = new THREE.Vector3(0, 0, 1);

export interface RibbonShape {
  /** Centre line of the ribbon. */
  points: [number, number, number][];
  /** Half-width at position u (0 = start, 1 = end). */
  width: (u: number) => number;
  /** Twist in radians at position u. */
  twist: (u: number) => number;
  /** Offsets the motion so two ribbons do not move in step. */
  phase: number;
}

interface RibbonProps {
  shape: RibbonShape;
  /** 0 = calm, 1 = agent is thinking. */
  energy: React.RefObject<number>;
}

/** A flat strip swept along a curve, gently waving and twisting over time. */
export function Ribbon({ shape, energy }: RibbonProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const clock = useRef(0);

  const { geometry, centres, sides, tangents } = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(
      shape.points.map((point) => new THREE.Vector3(...point)),
      false,
      'catmullrom',
      0.5,
    );
    const centres: THREE.Vector3[] = [];
    const sides: THREE.Vector3[] = [];
    const tangents: THREE.Vector3[] = [];
    for (let i = 0; i <= LENGTH_SEGMENTS; i += 1) {
      const u = i / LENGTH_SEGMENTS;
      const tangent = curve.getTangentAt(u).normalize();
      const side = new THREE.Vector3().crossVectors(tangent, Z_AXIS);
      if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
      centres.push(curve.getPointAt(u));
      tangents.push(tangent);
      sides.push(side.normalize());
    }

    const geometry = new THREE.BufferGeometry();
    const vertexCount = (LENGTH_SEGMENTS + 1) * (WIDTH_SEGMENTS + 1);
    geometry.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(vertexCount * 3), 3),
    );
    const indices: number[] = [];
    for (let i = 0; i < LENGTH_SEGMENTS; i += 1) {
      for (let j = 0; j < WIDTH_SEGMENTS; j += 1) {
        const a = i * (WIDTH_SEGMENTS + 1) + j;
        const b = a + WIDTH_SEGMENTS + 1;
        indices.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
    geometry.setIndex(indices);
    return { geometry, centres, sides, tangents };
  }, [shape]);

  const scratch = useMemo(
    () => ({ normal: new THREE.Vector3(), centre: new THREE.Vector3() }),
    [],
  );

  useFrame((_, delta) => {
    const speed = 1 + energy.current * 2.2;
    clock.current += Math.min(delta, 0.1) * speed;
    const time = clock.current + shape.phase;
    const positions = geometry.getAttribute('position') as THREE.BufferAttribute;
    const array = positions.array as Float32Array;
    let offset = 0;
    for (let i = 0; i <= LENGTH_SEGMENTS; i += 1) {
      const u = i / LENGTH_SEGMENTS;
      const twist = shape.twist(u) + 0.22 * Math.sin(time * 0.45 + u * 5);
      scratch.normal.copy(sides[i]!).applyAxisAngle(tangents[i]!, twist);
      scratch.centre.copy(centres[i]!);
      scratch.centre.z += 0.3 * Math.sin(u * 6.5 - time * 0.7);
      scratch.centre.y += 0.08 * Math.sin(u * 4 + time * 0.5);
      const halfWidth = shape.width(u);
      for (let j = 0; j <= WIDTH_SEGMENTS; j += 1) {
        const across = (j / WIDTH_SEGMENTS) * 2 - 1;
        // A slight bow across the width catches the light like fabric.
        const bow = (1 - across * across) * 0.12 * halfWidth;
        array[offset] = scratch.centre.x + scratch.normal.x * across * halfWidth;
        array[offset + 1] = scratch.centre.y + scratch.normal.y * across * halfWidth;
        array[offset + 2] = scratch.centre.z + scratch.normal.z * across * halfWidth + bow;
        offset += 3;
      }
    }
    positions.needsUpdate = true;
    geometry.computeVertexNormals();
  });

  return (
    <mesh ref={meshRef} geometry={geometry} frustumCulled={false}>
      <meshStandardMaterial
        color="#a00534"
        emissive="#3d0013"
        emissiveIntensity={0.9}
        roughness={0.42}
        metalness={0.2}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}
