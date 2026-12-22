"use client";
import { useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Float } from "@react-three/drei";
import * as THREE from "three";
import { BOWTIE, JACKET, TROUSERS, type Pt } from "../art/shapes";

/* ---------- Suiting fabric: a rippling navy cloth with brass pinstripes ---------- */
const fabricVertex = /* glsl */ `
  uniform float uTime; uniform vec2 uMouse;
  varying vec2 vUv; varying float vShade;
  void main() {
    vUv = uv;
    vec3 p = position;
    float w = sin(p.x * 0.55 + uTime * 0.6) * 0.35 + sin(p.y * 0.8 - uTime * 0.45) * 0.25 + sin((p.x + p.y) * 0.35 + uTime * 0.3) * 0.3;
    float d = distance(uv, uMouse * 0.5 + 0.5);
    w += exp(-d * 6.0) * 0.6 * sin(uTime * 1.5 - d * 18.0);
    p.z += w;
    // fake lighting from the slope of the wave
    float dx = cos(p.x * 0.55 + uTime * 0.6) * 0.19 + cos((p.x + p.y) * 0.35 + uTime * 0.3) * 0.1;
    vShade = 0.72 + dx * 0.9 + w * 0.12;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`;
const fabricFragment = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv; varying float vShade;
  void main() {
    vec3 navy = vec3(0.075, 0.125, 0.227);
    vec3 brass = vec3(0.79, 0.63, 0.39);
    // twill weave texture
    float twill = step(0.5, fract((vUv.x + vUv.y) * 260.0)) * 0.035;
    // pinstripes
    float e = 0.5 - abs(fract(vUv.x * 34.0) - 0.5);
    float stripe = 1.0 - smoothstep(0.003, 0.009, e);
    vec3 col = navy * (vShade + twill);
    col = mix(col, brass * (0.45 + vShade * 0.5), stripe * 0.6);
    // soft vignette
    float v = smoothstep(1.05, 0.35, distance(vUv, vec2(0.5)));
    gl_FragColor = vec4(col * (0.55 + v * 0.55), 1.0);
  }`;

function Fabric({ quality }: { quality: number }) {
  const mat = useRef<THREE.ShaderMaterial>(null);
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uMouse: { value: new THREE.Vector2() } }), []);
  useFrame((state, dt) => {
    if (!mat.current) return;
    mat.current.uniforms.uTime.value += dt;
    mat.current.uniforms.uMouse.value.lerp(state.pointer, 0.05);
  });
  const seg = Math.round(90 * quality);
  return (
    <mesh position={[0, 0, -3]} rotation={[-0.12, 0, 0]}>
      <planeGeometry args={[26, 16, seg, seg]} />
      <shaderMaterial toneMapped={false} ref={mat} vertexShader={fabricVertex} fragmentShader={fabricFragment} uniforms={uniforms} />
    </mesh>
  );
}

/* ---------- Garments: original silhouettes extruded into 3D ---------- */
function useShape(pts: Pt[], view: [number, number], scale: number) {
  return useMemo(() => {
    const s = new THREE.Shape();
    pts.forEach(([x, y], i) => {
      const X = (x - view[0] / 2) * scale;
      const Y = -(y - view[1] / 2) * scale;
      if (i === 0) s.moveTo(X, Y);
      else s.lineTo(X, Y);
    });
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 3 });
    g.center();
    return g;
  }, [pts, view, scale]);
}

const LAPEL_L: Pt[] = [[70, 20], [86, 112], [100, 134], [100, 44], [92, 38]];
const LAPEL_R: Pt[] = LAPEL_L.map(([x, y]) => [200 - x, y]);

function Lapels({ scale, view }: { scale: number; view: [number, number] }) {
  const mk = (pts: Pt[]) => {
    const s = new THREE.Shape();
    pts.forEach(([x, y], i) => (i ? s.lineTo : s.moveTo).call(s, (x - view[0] / 2) * scale, -(y - view[1] / 2) * scale));
    s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false });
  };
  const l = useMemo(() => mk(LAPEL_L), []); // eslint-disable-line react-hooks/exhaustive-deps
  const r = useMemo(() => mk(LAPEL_R), []); // eslint-disable-line react-hooks/exhaustive-deps
  // The body geometry was centred on its bounds (y 20–222), which shifts it up by 5 units
  return (
    <group position={[0, 5 * scale, 0.105]}>
      <mesh geometry={l}><meshStandardMaterial color="#14161c" roughness={0.3} metalness={0.2} /></mesh>
      <mesh geometry={r}><meshStandardMaterial color="#14161c" roughness={0.3} metalness={0.2} /></mesh>
      <mesh position={[0, (view[1] / 2 - 150) * scale, 0.02]}><sphereGeometry args={[0.035, 12, 12]} /><meshStandardMaterial color="#14161c" /></mesh>
    </group>
  );
}

function Hanger({ width, y }: { width: number; y: number }) {
  const geo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-width / 2, y, 0.05),
      new THREE.Vector3(0, y + 0.32, 0.05),
      new THREE.Vector3(width / 2, y, 0.05),
    ]);
    return new THREE.TubeGeometry(curve, 24, 0.025, 8, false);
  }, [width, y]);
  const hook = useMemo(() => {
    const c = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, y + 0.32, 0.05),
      new THREE.Vector3(0, y + 0.5, 0.05),
      new THREE.Vector3(0.1, y + 0.62, 0.05),
      new THREE.Vector3(0.02, y + 0.7, 0.05),
    ]);
    return new THREE.TubeGeometry(c, 20, 0.02, 8, false);
  }, [y]);
  return (
    <group>
      <mesh geometry={geo}><meshStandardMaterial color="#c9a063" metalness={0.8} roughness={0.25} /></mesh>
      <mesh geometry={hook}><meshStandardMaterial color="#c9a063" metalness={0.8} roughness={0.25} /></mesh>
    </group>
  );
}

function Garment({ kind, position, color, speed = 1, tilt = 0 }: { kind: "jacket" | "trousers" | "bowtie"; position: [number, number, number]; color: string; speed?: number; tilt?: number }) {
  const def = kind === "jacket" ? JACKET : kind === "trousers" ? TROUSERS : BOWTIE;
  const scale = kind === "bowtie" ? 0.012 : 0.0115;
  const geo = useShape(def.outline, def.view, scale);
  const g = useRef<THREE.Group>(null);
  useFrame((state) => {
    if (!g.current) return;
    const t = state.clock.elapsedTime * speed;
    g.current.rotation.y = Math.sin(t * 0.5) * 0.45 + state.pointer.x * 0.25 + tilt;
    g.current.rotation.x = state.pointer.y * -0.12;
  });
  const height = def.view[1] * scale;
  return (
    <Float speed={1.4 * speed} rotationIntensity={0.15} floatIntensity={0.6}>
      <group ref={g} position={position}>
        <mesh geometry={geo} castShadow>
          <meshStandardMaterial color={color} roughness={0.75} metalness={0.05} />
        </mesh>
        {kind === "jacket" && <Lapels scale={scale} view={def.view} />}
        {kind !== "bowtie" && <Hanger width={def.view[0] * scale * 0.72} y={height / 2 - 0.02} />}
      </group>
    </Float>
  );
}

function Layout({ sides }: { sides: boolean }) {
  const { viewport } = useThree();
  const vw = viewport.width, vh = viewport.height;
  const k = Math.min(1.15, Math.max(0.55, vw / 9)); // garment scale follows the space available
  const tall = vw / vh < 1; // phones: hang the garments in the top corners, clear of the headline
  if (sides)
    return (
      <group scale={k}>
        <Garment kind="jacket" position={[-vw * 0.37 / k, (tall ? vh * 0.3 : vh * 0.04) / k, 0.4]} color="#f1e7d6" speed={0.9} tilt={0.3} />
        <Garment kind="trousers" position={[vw * 0.38 / k, (tall ? vh * 0.28 : 0) / k, 0.3]} color="#3a4a6b" speed={1.1} tilt={-0.3} />
        <Garment kind="bowtie" position={[0, -vh * 0.36 / k, 0.8]} color="#c9a063" speed={1.3} />
      </group>
    );
  return (
    <group scale={k}>
      <Garment kind="jacket" position={[-0.95, 0.1, 0.5]} color="#f1e7d6" speed={0.9} tilt={0.25} />
      <Garment kind="trousers" position={[1.15, -0.05, 0]} color="#3a4a6b" speed={1.1} tilt={-0.25} />
      <Garment kind="bowtie" position={[-0.95, 1.55, 1.1]} color="#c9a063" speed={1.3} />
    </group>
  );
}

function Rig() {
  useFrame((state) => {
    state.camera.position.x = THREE.MathUtils.lerp(state.camera.position.x, state.pointer.x * 0.5, 0.04);
    state.camera.position.y = THREE.MathUtils.lerp(state.camera.position.y, state.pointer.y * 0.3, 0.04);
    state.camera.lookAt(0, 0, 0);
  });
  return null;
}

export default function WardrobeScene({ layout = "sides", animate = true }: { layout?: "sides" | "cluster"; animate?: boolean }) {
  const lowPower = typeof navigator !== "undefined" && (navigator.hardwareConcurrency ?? 8) <= 4;
  const quality = lowPower ? 0.5 : 1;
  const sides = layout === "sides";
  return (
    <Canvas
      dpr={[1, lowPower ? 1.25 : 1.75]}
      camera={{ position: [0, 0, 6.5], fov: 45 }}
      frameloop={animate ? "always" : "demand"}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      aria-hidden
    >
      <ambientLight intensity={0.55} />
      <directionalLight position={[3, 4, 5]} intensity={1.4} />
      <pointLight position={[-4, -2, 3]} intensity={18} color="#c9a063" />
      <Fabric quality={quality} />
      <Layout sides={sides} />
      {animate && <Rig />}
    </Canvas>
  );
}
