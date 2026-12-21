"use client";

import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { Bloom, EffectComposer, ToneMapping } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import type { SignalPalette, ThemeMode } from "@/config/site";
import type { GitHubTelemetry } from "@/lib/telemetry";
import {
  getGridDimensions,
  LedMatrixEngine,
  type LedCellTelemetry,
  type LedGridSize,
  type LedLayerFilter,
  type LedMode,
} from "@/engine/led";

export interface BurstSignal {
  seq: number;
  col?: number;
  row?: number;
}

export interface LedMatrix3DProps {
  telemetry: GitHubTelemetry;
  gridSize: LedGridSize;
  mode: LedMode;
  layer: LedLayerFilter;
  marqueeText: string;
  signalPalette: SignalPalette;
  theme: ThemeMode;
  winterMode: boolean;
  snowEnabled: boolean;
  burstSignal: BurstSignal;
  isVisible: boolean;
  paused: boolean;
  staticSnapshot: boolean;
  onHoverCell: (cell: LedCellTelemetry | null) => void;
  onCellClick?: (col: number, row: number) => void;
  onWebGLFallback?: () => void;
}

const VERTEX_SHADER = /* glsl */ `
uniform sampler2D uStateTex;
uniform vec2 uGridSize;
uniform float uMaxHeight;
uniform float uHoveredId;

varying float vIntensity;
varying float vTag;
varying float vHdr;
varying float vLocalY;
varying vec3 vNormalDir;
varying float vHovered;

void main() {
  float id = float(gl_InstanceID);
  float col = mod(id, uGridSize.x);
  float row = floor(id / uGridSize.x);
  vec2 texUv = (vec2(col, row) + 0.5) / uGridSize;
  vec4 state = texture2D(uStateTex, texUv);

  vIntensity = state.r;
  vTag = floor(state.b * 255.0 + 0.5);
  vHdr = state.a;
  vLocalY = position.y;
  vNormalDir = normal;
  vHovered = abs(id - uHoveredId) < 0.25 ? 1.0 : 0.0;

  float baseH = 0.16;
  float activeH = baseH + state.g * uMaxHeight + vHovered * 0.45;
  vec3 scaledPos = vec3(position.x, position.y * activeH, position.z);

  vec4 worldPos = instanceMatrix * vec4(scaledPos, 1.0);
  gl_Position = projectionMatrix * modelViewMatrix * worldPos;
}
`;

const FRAGMENT_SHADER = /* glsl */ `
uniform vec3 uOffColor;
uniform vec3 uCommitColor;
uniform vec3 uReviewColor;
uniform vec3 uPrColor;
uniform vec3 uAccentColor;
uniform float uIsDark;
uniform float uWinterStyle;

varying float vIntensity;
varying float vTag;
varying float vHdr;
varying float vLocalY;
varying vec3 vNormalDir;
varying float vHovered;

void main() {
  vec3 baseCol = uOffColor;
  if (vTag > 3.5) {
    baseCol = uAccentColor;
  } else if (vTag > 2.5) {
    baseCol = uPrColor;
  } else if (vTag > 1.5) {
    baseCol = uReviewColor;
  } else if (vTag > 0.5) {
    baseCol = uCommitColor;
  }

  vec3 lightDir = normalize(vec3(0.35, 0.88, 0.42));
  float ndl = max(dot(normalize(vNormalDir), lightDir), 0.0);
  float faceShade = mix(0.55, 1.08, ndl);
  float capBoost = smoothstep(0.65, 1.0, vLocalY);

  vec3 color;
  if (vTag < 0.5 || vIntensity < 0.05) {
    color = uOffColor * faceShade;
    // Subtle crystalline frost tint on idle board caps in New Year mode
    if (uWinterStyle > 0.5 && vLocalY > 0.92) {
      color += vec3(0.02, 0.035, 0.055) * uIsDark;
    }
  } else {
    float hdrScale = vHdr > 0.5
      ? mix(1.18, 2.08, (vHdr - 0.5) * 2.0) * mix(0.76, 1.0, uIsDark)
      : 0.94;
    float lum = (0.32 + vIntensity * 0.85) * mix(0.76, 1.18, capBoost) * hdrScale;
    color = mix(uOffColor, baseCol, 0.35 + vIntensity * 0.65) * faceShade * lum;

    // Snow-capped frost crown on elevated alpine pillars (zero extra draw calls)
    if (uWinterStyle > 0.5 && vLocalY > 0.84 && vIntensity > 0.32 && vTag < 3.5) {
      float snowMask = smoothstep(0.84, 0.99, vLocalY) * 0.36;
      vec3 frostTint = mix(vec3(0.95, 0.98, 1.05), vec3(1.18, 1.32, 1.48), uIsDark);
      color = mix(color, frostTint, snowMask);
    }
  }

  if (vHovered > 0.5) {
    color = mix(color, vec3(1.65, 1.65, 1.65), 0.48);
  }

  gl_FragColor = vec4(color, 1.0);
}
`;

function toLinearColor(rgb: [number, number, number]): THREE.Color {
  return new THREE.Color(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255).convertSRGBToLinear();
}

interface GpuResources {
  engine: LedMatrixEngine;
  geometry: THREE.BoxGeometry;
  stateTexture: THREE.DataTexture;
  material: THREE.ShaderMaterial;
  width: number;
  height: number;
}

/**
 * Optional 160-particle 3D winter snowfall hovering above the InstancedMesh board.
 * Mounted only in New Year 2027 edition when snow is enabled and motion is allowed.
 */
function WinterSnowPoints({
  gridSize,
  theme,
  active,
}: {
  gridSize: LedGridSize;
  theme: ThemeMode;
  active: boolean;
}) {
  const pointsRef = useRef<THREE.Points | null>(null);
  const dataRef = useRef<{
    geometry: THREE.BufferGeometry;
    material: THREE.PointsMaterial;
    speeds: Float32Array;
    phases: Float32Array;
    spanX: number;
    spanZ: number;
  } | null>(null);

  useEffect(() => {
    const pts = pointsRef.current;
    if (!pts) return;

    const count = 160;
    const spanX = gridSize === "64x16" ? 58 : 54;
    const spanZ = gridSize === "64x16" ? 18 : 10;
    const positions = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    const phases = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * spanX;
      positions[i * 3 + 1] = Math.random() * 14 + 0.8;
      positions[i * 3 + 2] = (Math.random() - 0.5) * spanZ;
      speeds[i] = 1.6 + Math.random() * 2.1;
      phases[i] = Math.random() * Math.PI * 2;
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));

    const material = new THREE.PointsMaterial({
      color: theme === "dark" ? "#dbeafe" : "#64748b",
      size: 0.24,
      transparent: true,
      opacity: theme === "dark" ? 0.62 : 0.45,
      depthWrite: false,
    });

    pts.geometry = geometry;
    pts.material = material;
    dataRef.current = { geometry, material, speeds, phases, spanX, spanZ };

    return () => {
      dataRef.current = null;
      geometry.dispose();
      material.dispose();
    };
  }, [gridSize, theme]);

  useFrame((state, delta) => {
    if (!active) return;
    const d = dataRef.current;
    if (!d) return;
    const posAttr = d.geometry.getAttribute("position") as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const count = d.speeds.length;

    for (let i = 0; i < count; i++) {
      const ix = i * 3;
      arr[ix + 1] -= d.speeds[i] * dt;
      arr[ix] += Math.sin(t * 0.9 + d.phases[i]) * 0.55 * dt;
      if (arr[ix + 1] < 0.2) {
        arr[ix + 1] = 14.5;
        arr[ix] = (Math.random() - 0.5) * d.spanX;
        arr[ix + 2] = (Math.random() - 0.5) * d.spanZ;
      }
    }
    posAttr.needsUpdate = true;
  });

  return <points ref={pointsRef} frustumCulled={false} />;
}

function InstancedLedField({
  telemetry,
  gridSize,
  mode,
  layer,
  marqueeText,
  signalPalette,
  theme,
  winterMode,
  burstSignal,
  isVisible,
  paused,
  staticSnapshot,
  onHoverCell,
  onCellClick,
}: Omit<LedMatrix3DProps, "onWebGLFallback" | "snowEnabled">) {
  const { invalidate } = useThree();
  const meshRef = useRef<THREE.InstancedMesh | null>(null);
  const gpuRef = useRef<GpuResources | null>(null);
  const elapsedRef = useRef<number>(0);
  const hoveredIdRef = useRef<number>(-1);
  const lastBurstSeqRef = useRef<number>(burstSignal.seq);

  const dims = getGridDimensions(gridSize);
  const count = dims.width * dims.height;

  // Create and attach single InstancedMesh GPU resources
  useEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;

    const engine = new LedMatrixEngine(telemetry, gridSize);
    const { width, height } = engine.getDimensions();

    const geometry = new THREE.BoxGeometry(0.74, 1.0, 0.74);
    geometry.translate(0, 0.5, 0);

    const stateTexture = new THREE.DataTexture(
      engine.buffer.data,
      width,
      height,
      THREE.RGBAFormat,
      THREE.UnsignedByteType
    );
    stateTexture.minFilter = THREE.NearestFilter;
    stateTexture.magFilter = THREE.NearestFilter;
    stateTexture.generateMipmaps = false;
    stateTexture.flipY = false;

    const isDark = theme === "dark";
    const offHex = winterMode
      ? isDark
        ? "#1b2535"
        : "#c9d4e3"
      : isDark
        ? "#242830"
        : "#cfc8bb";

    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      toneMapped: false,
      uniforms: {
        uStateTex: { value: stateTexture },
        uGridSize: { value: new THREE.Vector2(width, height) },
        uMaxHeight: { value: gridSize === "64x16" ? 2.65 : 3.2 },
        uHoveredId: { value: -1 },
        uOffColor: { value: new THREE.Color(offHex).convertSRGBToLinear() },
        uCommitColor: { value: toLinearColor(signalPalette.rgb) },
        uReviewColor: { value: toLinearColor(signalPalette.reviewRgb) },
        uPrColor: { value: toLinearColor(signalPalette.prRgb) },
        uAccentColor: {
          value: new THREE.Color(isDark ? "#f4f8ff" : "#181d26").convertSRGBToLinear(),
        },
        uIsDark: { value: isDark ? 1.0 : 0.0 },
        uWinterStyle: { value: winterMode ? 1.0 : 0.0 },
      },
    });

    mesh.geometry = geometry;
    mesh.material = material;

    const pitch = gridSize === "64x16" ? 0.92 : 1.0;
    const dummy = new THREE.Object3D();
    const halfW = (width - 1) * pitch * 0.5;
    const halfH = (height - 1) * pitch * 0.5;

    for (let i = 0; i < count; i++) {
      const col = i % width;
      const row = Math.floor(i / width);
      dummy.position.set(col * pitch - halfW, 0, row * pitch - halfH);
      dummy.scale.set(pitch, 1, pitch);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();

    engine.step(0, elapsedRef.current, {
      mode,
      layer,
      marqueeText,
      staticSnapshot,
    });
    stateTexture.needsUpdate = true;

    gpuRef.current = {
      engine,
      geometry,
      stateTexture,
      material,
      width,
      height,
    };
    hoveredIdRef.current = -1;
    invalidate();

    return () => {
      gpuRef.current = null;
      geometry.dispose();
      stateTexture.dispose();
      material.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [telemetry, gridSize, count, invalidate]);

  // Sync theme, winter shader style, and signal color uniforms
  useEffect(() => {
    const gpu = gpuRef.current;
    if (!gpu) return;
    const isDark = theme === "dark";
    const offHex = winterMode
      ? isDark
        ? "#1b2535"
        : "#c9d4e3"
      : isDark
        ? "#242830"
        : "#cfc8bb";

    gpu.material.uniforms.uOffColor.value.set(offHex).convertSRGBToLinear();
    gpu.material.uniforms.uCommitColor.value.copy(toLinearColor(signalPalette.rgb));
    gpu.material.uniforms.uReviewColor.value.copy(toLinearColor(signalPalette.reviewRgb));
    gpu.material.uniforms.uPrColor.value.copy(toLinearColor(signalPalette.prRgb));
    gpu.material.uniforms.uAccentColor.value
      .set(isDark ? "#f4f8ff" : "#181d26")
      .convertSRGBToLinear();
    gpu.material.uniforms.uIsDark.value = isDark ? 1.0 : 0.0;
    gpu.material.uniforms.uWinterStyle.value = winterMode ? 1.0 : 0.0;
    invalidate();
  }, [signalPalette, theme, winterMode, invalidate]);

  // Handle external IGNITE 2027 burst triggers
  useEffect(() => {
    if (burstSignal.seq === lastBurstSeqRef.current) return;
    lastBurstSeqRef.current = burstSignal.seq;
    const gpu = gpuRef.current;
    if (!gpu) return;
    gpu.engine.triggerBurst(burstSignal.col, burstSignal.row);
    invalidate();
  }, [burstSignal, invalidate]);

  // Immediate repaint when mode/layer/text changes while paused or demand-driven
  useEffect(() => {
    const gpu = gpuRef.current;
    if (!gpu) return;
    gpu.engine.step(0, elapsedRef.current, {
      mode,
      layer,
      marqueeText,
      staticSnapshot,
    });
    gpu.stateTexture.needsUpdate = true;
    invalidate();
  }, [mode, layer, marqueeText, staticSnapshot, invalidate]);

  useFrame((_, delta) => {
    if (!isVisible || paused || staticSnapshot) return;
    const gpu = gpuRef.current;
    if (!gpu) return;
    const dt = Math.min(delta, 0.05);
    elapsedRef.current += dt;
    gpu.engine.step(dt, elapsedRef.current, {
      mode,
      layer,
      marqueeText,
      staticSnapshot: false,
    });
    gpu.stateTexture.needsUpdate = true;
  });

  function handlePointerMove(e: ThreeEvent<PointerEvent>) {
    e.stopPropagation();
    const gpu = gpuRef.current;
    const id = e.instanceId;
    if (!gpu || typeof id !== "number") return;
    if (hoveredIdRef.current !== id) {
      hoveredIdRef.current = id;
      gpu.material.uniforms.uHoveredId.value = id;
      const col = id % gpu.width;
      const row = Math.floor(id / gpu.width);
      onHoverCell(gpu.engine.inspectCell(col, row));
      invalidate();
    }
  }

  function handlePointerOut() {
    const gpu = gpuRef.current;
    if (hoveredIdRef.current !== -1) {
      hoveredIdRef.current = -1;
      if (gpu) {
        gpu.material.uniforms.uHoveredId.value = -1;
      }
      onHoverCell(null);
      invalidate();
    }
  }

  function handleClick(e: ThreeEvent<MouseEvent>) {
    e.stopPropagation();
    const gpu = gpuRef.current;
    const id = e.instanceId;
    if (!gpu || typeof id !== "number") return;
    const col = id % gpu.width;
    const row = Math.floor(id / gpu.width);
    if (winterMode) {
      gpu.engine.triggerBurst(col, row);
      onCellClick?.(col, row);
      invalidate();
    }
  }

  return (
    <instancedMesh
      key={gridSize}
      ref={meshRef}
      args={[undefined, undefined, count]}
      frustumCulled={false}
      onPointerMove={handlePointerMove}
      onPointerOut={handlePointerOut}
      onClick={handleClick}
    />
  );
}

class WebGLErrorBoundary extends React.Component<
  { children: React.ReactNode; onError?: () => void },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode; onError?: () => void }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch(): void {
    this.props.onError?.();
  }

  render() {
    if (this.state.hasError) {
      return null;
    }
    return this.props.children;
  }
}

export default function LedMatrix3D(props: LedMatrix3DProps) {
  const {
    gridSize,
    theme,
    winterMode,
    snowEnabled,
    isVisible,
    paused,
    staticSnapshot,
    onWebGLFallback,
  } = props;
  const shouldAnimate = isVisible && !paused && !staticSnapshot;

  const bgHex = winterMode
    ? theme === "dark"
      ? "#090e16"
      : "#dce5f0"
    : theme === "dark"
      ? "#0e1013"
      : "#e3ddd2";

  const cameraPos: [number, number, number] =
    gridSize === "64x16" ? [0, 29, 24] : [0, 22, 16];

  return (
    <WebGLErrorBoundary onError={onWebGLFallback}>
      <div className="relative h-[280px] w-full sm:h-[340px] lg:h-[380px]">
        <Canvas
          dpr={[1, 1.5]}
          frameloop={shouldAnimate ? "always" : "demand"}
          camera={{ position: cameraPos, fov: 35, near: 0.5, far: 160 }}
          gl={{
            antialias: true,
            powerPreference: "high-performance",
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.0,
          }}
          onCreated={({ gl }) => {
            gl.domElement.addEventListener("webglcontextlost", (e) => {
              e.preventDefault();
              onWebGLFallback?.();
            });
          }}
        >
          <color attach="background" args={[bgHex]} />

          <InstancedLedField
            telemetry={props.telemetry}
            gridSize={props.gridSize}
            mode={props.mode}
            layer={props.layer}
            marqueeText={props.marqueeText}
            signalPalette={props.signalPalette}
            theme={props.theme}
            winterMode={props.winterMode}
            burstSignal={props.burstSignal}
            isVisible={props.isVisible}
            paused={props.paused}
            staticSnapshot={props.staticSnapshot}
            onHoverCell={props.onHoverCell}
            onCellClick={props.onCellClick}
          />

          {winterMode && snowEnabled && !staticSnapshot && (
            <WinterSnowPoints
              gridSize={gridSize}
              theme={theme}
              active={shouldAnimate}
            />
          )}

          <OrbitControls
            makeDefault
            enablePan={false}
            enableDamping
            dampingFactor={0.08}
            minDistance={16}
            maxDistance={52}
            minPolarAngle={0.35}
            maxPolarAngle={1.25}
          />

          <EffectComposer multisampling={0}>
            <Bloom
              mipmapBlur
              luminanceThreshold={1.0}
              luminanceSmoothing={0.22}
              intensity={theme === "dark" ? (winterMode ? 0.62 : 0.52) : 0.22}
              height={240}
            />
            <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
          </EffectComposer>
        </Canvas>
      </div>
    </WebGLErrorBoundary>
  );
}
