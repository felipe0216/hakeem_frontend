import { useFrame, useThree } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { waveHeight } from './waveMath';

const COLUMNS = 190;
const ROWS = 64;
const WIDTH = 19;
const DEPTH = 10;

const vertexShader = /* glsl */ `
  uniform float uTime;
  uniform float uEnergy;
  uniform float uPixelRatio;
  uniform vec2 uPointer;
  uniform float uPointerStrength;
  varying float vHeight;
  varying float vFade;
  varying float vX;

  void main() {
    vec3 p = position;
    float pace = 1.0 + uEnergy * 1.4;
    float h = sin(p.x * 0.55 + uTime * 0.55 * pace) * 0.38
            + sin(p.z * 0.9 + uTime * 0.4 * pace) * 0.22
            + sin((p.x + p.z) * 0.33 - uTime * 0.3 * pace) * 0.42;
    h *= 1.0 + uEnergy * 0.6;
    float d = distance(p.xz, uPointer);
    h += 0.7 * exp(-d * d * 0.45) * uPointerStrength;
    p.y += h;

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = (34.0 + uEnergy * 10.0) * uPixelRatio / -mv.z;

    vHeight = h;
    vX = p.x;
    float edgeX = 1.0 - smoothstep(${(WIDTH / 2 - 3).toFixed(1)}, ${(WIDTH / 2).toFixed(1)}, abs(p.x));
    float edgeZ = smoothstep(${(-DEPTH).toFixed(1)}, ${(-DEPTH + 4).toFixed(1)}, p.z);
    vFade = edgeX * edgeZ;
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uColorLow;
  uniform vec3 uColorHigh;
  uniform vec3 uColorAccent;
  varying float vHeight;
  varying float vFade;
  varying float vX;

  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float dot = smoothstep(0.5, 0.12, d);
    vec3 color = mix(uColorLow, uColorHigh, smoothstep(-0.6, 0.9, vHeight));
    float accent = smoothstep(-5.5, -1.0, vX) * (1.0 - smoothstep(0.5, 4.5, vX));
    color = mix(color, uColorAccent, accent * 0.75);
    gl_FragColor = vec4(color, dot * vFade * (0.35 + 0.65 * smoothstep(-0.8, 0.8, vHeight)));
  }
`;

interface WavesProps {
  energy: React.RefObject<number>;
  /** Pointer position in the wave field's own x/z space. */
  pointer: React.RefObject<{ x: number; z: number; strength: number }>;
}

interface Pin {
  x: number;
  z: number;
  height: number;
  accent: boolean;
}

const PINS: Pin[] = [
  { x: -6.2, z: -1.2, height: 1.5, accent: false },
  { x: -5.4, z: -2.4, height: 2.3, accent: false },
  { x: -5.0, z: -0.6, height: 1.2, accent: true },
  { x: -4.1, z: -1.8, height: 1.9, accent: true },
  { x: -3.3, z: -3.2, height: 2.8, accent: false },
  { x: 1.6, z: -2.6, height: 2.0, accent: true },
  { x: 2.7, z: -1.0, height: 2.6, accent: false },
  { x: 3.6, z: -3.4, height: 1.6, accent: false },
  { x: 4.6, z: -1.6, height: 2.9, accent: true },
  { x: 5.5, z: -2.8, height: 1.4, accent: false },
  { x: 6.3, z: -0.8, height: 2.1, accent: false },
];

/** A field of dots rolling like water, with thin "data pins" standing on it. */
export function Waves({ energy, pointer }: WavesProps) {
  const pixelRatio = useThree((state) => state.viewport.dpr);
  const clock = useRef(0);

  const { pointsGeometry, material } = useMemo(() => {
    const positions = new Float32Array(COLUMNS * ROWS * 3);
    let offset = 0;
    for (let row = 0; row < ROWS; row += 1) {
      for (let column = 0; column < COLUMNS; column += 1) {
        positions[offset] = (column / (COLUMNS - 1) - 0.5) * WIDTH;
        positions[offset + 1] = 0;
        positions[offset + 2] = -(row / (ROWS - 1)) * DEPTH + 2;
        offset += 3;
      }
    }
    const pointsGeometry = new THREE.BufferGeometry();
    pointsGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uEnergy: { value: 0 },
        uPixelRatio: { value: 1 },
        uPointer: { value: new THREE.Vector2(100, 100) },
        uPointerStrength: { value: 0 },
        uColorLow: { value: new THREE.Color('#3f7fb0') },
        uColorHigh: { value: new THREE.Color('#e6f2fb') },
        uColorAccent: { value: new THREE.Color('#e0507a') },
      },
    });
    return { pointsGeometry, material };
  }, []);

  const { pinLines, pinHeads } = useMemo(() => {
    const pinLines = new THREE.BufferGeometry();
    pinLines.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(PINS.length * 6), 3),
    );
    const pinHeads = new THREE.BufferGeometry();
    pinHeads.setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(PINS.length * 3), 3),
    );
    const colors = new Float32Array(PINS.length * 3);
    const lineColors = new Float32Array(PINS.length * 6);
    PINS.forEach((pin, index) => {
      const color = new THREE.Color(pin.accent ? '#d8345f' : '#f3eeea');
      color.toArray(colors, index * 3);
      color.toArray(lineColors, index * 6);
      color.toArray(lineColors, index * 6 + 3);
    });
    pinHeads.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    pinLines.setAttribute('color', new THREE.BufferAttribute(lineColors, 3));
    return { pinLines, pinHeads };
  }, []);

  useFrame((_, delta) => {
    clock.current += Math.min(delta, 0.1);
    const time = clock.current;
    const uniforms = material.uniforms;
    uniforms.uTime!.value = time;
    uniforms.uEnergy!.value = energy.current;
    uniforms.uPixelRatio!.value = pixelRatio;
    (uniforms.uPointer!.value as THREE.Vector2).set(pointer.current.x, pointer.current.z);
    uniforms.uPointerStrength!.value = pointer.current.strength;

    const lines = pinLines.getAttribute('position') as THREE.BufferAttribute;
    const heads = pinHeads.getAttribute('position') as THREE.BufferAttribute;
    PINS.forEach((pin, index) => {
      const base = waveHeight(pin.x, pin.z, time, energy.current);
      const top = base + pin.height * (1 + energy.current * 0.25);
      lines.setXYZ(index * 2, pin.x, base, pin.z);
      lines.setXYZ(index * 2 + 1, pin.x, top, pin.z);
      heads.setXYZ(index, pin.x, top, pin.z);
    });
    lines.needsUpdate = true;
    heads.needsUpdate = true;
  });

  return (
    <group>
      <points geometry={pointsGeometry} material={material} frustumCulled={false} />
      <lineSegments geometry={pinLines} frustumCulled={false}>
        <lineBasicMaterial vertexColors transparent opacity={0.55} />
      </lineSegments>
      <points geometry={pinHeads} frustumCulled={false}>
        <pointsMaterial vertexColors size={0.11} sizeAttenuation transparent opacity={0.95} />
      </points>
    </group>
  );
}
